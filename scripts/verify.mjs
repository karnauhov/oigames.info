import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { parse } from 'parse5';
import { preview } from 'astro';
import { base, origin, routes } from '../src/site.mjs';
import { assets, pages } from './check.mjs';
import lesson from '../src/lesson/catalog.json' with { type: 'json' };
import media from '../src/lesson/web/files.json' with { type: 'json' };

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
const languages = Object.keys(lesson.languages);
assert.deepEqual([...languages].sort(), ['en','es','uk']);
const videos = languages.map(lang => lang + '/labyrinth/video/');
const player = ['entry.js','player.js','player.css'];
const lessonFiles = [...player, 'poster.webp', ...languages.flatMap(l => [l+'.mp4', l+'.vtt'])].map(s => 'lesson/'+s);
const paths = [...pages, ...assets, ...lessonFiles, ...videos, '404.html', 'sitemap.xml'];
const fileOf = p => pages.includes(p) || videos.includes(p) ? p + 'index.html' : p;
const expected = paths.map(fileOf).sort();
assert.deepEqual(files('public').sort(), [...assets].sort(), 'Unreviewed public files');
assert.deepEqual(files('dist').sort(), expected, 'Unexpected or missing output files');
const external = ['https://www.youtube.com/@oigames_info','https://www.instagram.com/oigames.info/','https://x.com/oigames_info'];
const map = [...routes(), ...videos.map((path,i) => ({path,lang:languages[i],view:'video'}))];
const sitemap = readFileSync('dist/sitemap.xml','utf8');
assert.deepEqual([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]),
  map.filter(p => !p.alias).map(p => origin + base + p.path));
const hash = createHash('sha256');
const fragments = [], ids = new Map();
let links = 0;
for (const file of expected) {
  const data = readFileSync('dist/' + file);
  hash.update(file).update('\0').update(data).update('\0');
  if (lessonFiles.includes(file)) {
    const name = file.slice('lesson/'.length);
    assert.deepEqual(data,readFileSync('src/lesson/' + (player.includes(name) ? '' : 'web/') + name), file);
    if (name.endsWith('.mp4')) {
      const meta = media.renditions[name.split('.')[0]];
      assert.equal(data.length,meta.size);
      assert.equal(createHash('sha256').update(data).digest('hex'),meta.sha256);
    }
    continue;
  }
  if (assets.includes(file)) {
    assert.deepEqual(data, readFileSync('public/' + file), 'Changed asset ' + file);
    if (file === 'favicon.png') assert.equal(createHash('sha256').update(data).digest('hex'),
      'd260a45bde2d0be447392df378ea2fc7d3f9c1e205125b58ef66c45b5a15570c');
    continue;
  }
  if (file === 'sitemap.xml') continue;
  const missing = file === '404.html';
  const page = missing ? {path:file,view:'missing'} : map.find(p => fileOf(p.path) === file);
  const html = data.toString('utf8');
  assert(!/localhost:|127\.0\.0\.1|[A-Z]:[\\/]|private\/input|[?&]sample=/.test(html), file);
  const nodes = [...elements(parse(html))];
  const attrs = (tag, key) => nodes.filter(([n]) => n === tag).map(([,a]) => a[key]);
  const rel = type => nodes.filter(([n,a]) => n === 'link' && a.rel === type).map(([,a]) => a);
  assert.deepEqual(attrs('html','lang'), [page.lang || 'en'], file);
  assert.deepEqual(rel('icon'), [{rel:'icon',type:'image/png',href:base+'favicon.png'}], file);
  if (missing) {
    assert.deepEqual(attrs('form','action').sort(), languages.map(l=>base+l+'/labyrinth/cards/').sort());
    assert.deepEqual(attrs('input','name'),['q','q','q']);
    assert(nodes.some(([n,a]) => n==='meta' && a.name==='robots' && a.content==='noindex,nofollow'));
  } else {
    const canon = rel('canonical');
    assert.equal(canon.length,1,file);
    const og = property => nodes.filter(([n,a]) => n==='meta' && a.property==='og:'+property).map(([,a])=>a.content);
    assert.deepEqual(og('url'), [canon[0].href], file);
    const previewImage = page.view === 'video' ? 'lesson/poster.webp' :
      'art/' + (page.view === 'catalog' ? page.game.banner : page.game.cover);
    assert.deepEqual(og('image'), [origin + base + previewImage], file);
    assert.deepEqual(rel('alternate').map(a=>a.hreflang).sort(),[...languages].sort(),file);
    if (!page.alias) assert.equal(canon[0].href,origin+base+page.path,file);
  }
  const scripts = attrs('script','src').filter(Boolean);
  const withLesson = ['home','rules','turn','cards','card'].includes(page.view) && page.game.slug==='labyrinth';
  assert.deepEqual(scripts, page.view==='video' ? [base+'lesson/player.js'] :
    [base+'guide.js', ...(withLesson ? [base+'lesson/entry.js'] : [])], file);
  if (page.view==='video') {
    assert.deepEqual(attrs('video','preload'),['none']);
    assert.deepEqual(attrs('button','data-second').filter(Boolean),lesson.chapters.map(c=>String(c.start)));
    assert.deepEqual(attrs('button','data-seek').filter(Boolean),lesson.chapters.map(c=>String(c.seek)));
    const youtube = 'https://youtu.be/' + (lesson.youtube.byLanguage[page.lang] ?? lesson.youtube.videoId);
    const full = nodes.filter(([n,a]) => n==='a' && a.id==='lesson-full');
    assert.equal(full.length,1,file);
    const [,link] = full[0];
    assert(link.href===youtube && link.rel==='noopener noreferrer' && link.target==='_blank',file);
  }
  assert(!nodes.some(([n,a]) => ['iframe','base','object','embed'].includes(n) ||
    n==='form' && a.method!=='dialog' && !(missing && a.method==='get')),file);
  ids.set(page.path,new Set(nodes.map(([,a])=>a.id).filter(Boolean)));
  for (const [n,a] of nodes) {
    if (n === 'img') assert('alt' in a,file);
    const ref = a.src ?? a.href ?? a.action ?? (a.property === 'og:image' ? a.content : null);
    if (ref == null) continue;
    links++;
    if (external.includes(ref)) continue;
    if (page.view==='video' && n==='a' && a.id==='lesson-full') continue;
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
      if (file.endsWith('.html')) assert(response.headers.get('content-type').startsWith('text/html'));
      assert.deepEqual(Buffer.from(await response.arrayBuffer()),readFileSync('dist/'+file),url);
    }
  }
  for (const path of ['missing/','documents/','resources/','package.json','.git/config','phone/','assets/probe.svg'])
    assert.equal((await fetch(local+path)).status,404,path);
  if (process.platform === 'linux') for (const path of ['EN/labyrinth/rules/','Favicon.png'])
    assert.equal((await fetch(local+path)).status,404,path);
  console.log('Verified',process.platform,base,pages.length+videos.length+1,'pages',assets.length+lessonFiles.length,'assets',links,'links',hash.digest('hex'));
} finally { await server.stop(); }
