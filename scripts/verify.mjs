import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { parse } from 'parse5';
import { preview } from 'astro';
import { base, origin, routes } from '../src/site.mjs';
import { assets, pages } from './check.mjs';

function files(dir, prefix = '') {
  assert(lstatSync(dir).isDirectory(), 'Not a directory ' + dir);
  return readdirSync(dir).flatMap(name => {
    const path = dir + '/' + name;
    const entry = lstatSync(path);
    if (entry.isDirectory()) return files(path, prefix + name + '/');
    assert(entry.isFile() && entry.nlink === 1, 'Unsupported file or link ' + path);
    return prefix + name;
  });
}
function *elements(node) {
  if (node.tagName) yield [node.tagName, Object.fromEntries(node.attrs.map(a => [a.name,a.value]))];
  for (const child of node.childNodes ?? []) yield* elements(child);
  if (node.content) yield* elements(node.content);
}
const paths = [...pages, ...assets, 'sitemap.xml'];
const fileOf = p => pages.includes(p) ? p + 'index.html' : p;
const expected = paths.map(fileOf).sort();
assert.deepEqual(files('public').sort(), [...assets].sort(), 'Unreviewed public files');
assert.deepEqual(files('dist').sort(), expected, 'Unexpected or missing output files');
const external = ['https://www.youtube.com/@oigames_info','https://www.instagram.com/oigames.info/','https://x.com/oigames_info'];
const map = routes();
const sitemap = readFileSync('dist/sitemap.xml','utf8');
assert.deepEqual([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]),
  map.filter(p => !p.alias).map(p => origin + base + p.path));
const hash = createHash('sha256');
const fragments = [], ids = new Map();
let links = 0;
for (const file of expected) {
  const data = readFileSync('dist/' + file);
  hash.update(file).update('\0').update(data).update('\0');
  if (assets.includes(file)) {
    assert.deepEqual(data, readFileSync('public/' + file), 'Changed asset ' + file);
    if (file === 'favicon.svg') assert.equal(createHash('sha256').update(data).digest('hex'),
      'c0a4777716189aa7c8c560b602d5b810f03b72bfdf1616826d901a6e3e445d92');
    continue;
  }
  if (file === 'sitemap.xml') continue;
  const page = map.find(p => fileOf(p.path) === file);
  const html = data.toString('utf8');
  assert(!/localhost:|127\.0\.0\.1|[A-Z]:[\\/]|private\/input|[?&]sample=/.test(html), file);
  const nodes = [...elements(parse(html))];
  const attrs = (tag, key) => nodes.filter(([n]) => n === tag).map(([,a]) => a[key]);
  const rel = type => nodes.filter(([n,a]) => n === 'link' && a.rel === type).map(([,a]) => a);
  assert.deepEqual(attrs('html','lang'), [page.lang || 'en'], file);
  assert.deepEqual(rel('icon'), [{rel:'icon',type:'image/svg+xml',href:base+'favicon.svg'}], file);
  assert.equal(rel('canonical').length,1,file);
  assert.equal(rel('alternate').length,3,file);
  assert.deepEqual(attrs('script','src'), [base+'guide.js'],file);
  assert(!nodes.some(([n,a]) => ['iframe','base','object','embed'].includes(n) || n==='form' && a.method!=='dialog'),file);
  ids.set(page.path,new Set(nodes.map(([,a])=>a.id).filter(Boolean)));
  for (const [n,a] of nodes) {
    if (n === 'img') assert('alt' in a,file);
    const ref = a.src ?? a.href ?? (a.property === 'og:image' ? a.content : null);
    if (ref == null) continue;
    links++;
    if (external.includes(ref)) continue;
    const url = new URL(ref,origin+base+page.path);
    assert.equal(url.origin,origin,ref);
    assert(url.pathname.startsWith(base), ref);
    const dest = url.pathname.slice(base.length);
    assert(paths.includes(dest),file+' -> '+ref);
    if (url.hash) fragments.push([file,dest,url.hash.slice(1)]);
  }
}
for (const [file,dest,id] of fragments) assert(ids.get(dest)?.has(id),file+' -> '+dest+'#'+id);
for (const [,ref] of readFileSync('dist/guide.css','utf8').matchAll(/url\(['"]?([^'")]+)/g))
  assert(assets.includes(ref),ref);
const server = await preview({ server:{ host:'127.0.0.1', port:0 }, logLevel:'silent' });
try {
  const local = 'http://127.0.0.1:' + server.port + base;
  for (const path of paths) {
    const file = fileOf(path);
    for (const url of path.endsWith('/') ? [path,path.slice(0,-1)] : [path]) {
      const response = await fetch(local + url);
      assert.equal(response.status,200,url);
      if (pages.includes(path)) assert(response.headers.get('content-type').startsWith('text/html'));
      assert.deepEqual(Buffer.from(await response.arrayBuffer()),readFileSync('dist/'+file),url);
    }
  }
  for (const path of ['missing/','documents/','resources/','package.json','.git/config','phone/','assets/probe.svg'])
    assert.equal((await fetch(local+path)).status,404,path);
  if (process.platform === 'linux') for (const path of ['EN/labyrinth/rules/','Favicon.svg'])
    assert.equal((await fetch(local+path)).status,404,path);
  console.log('Verified',process.platform,base,pages.length,'pages',assets.length,'assets',links,'links',hash.digest('hex'));
} finally { await server.stop(); }
