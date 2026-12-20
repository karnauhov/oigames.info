import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { parse } from 'parse5';
import { preview } from 'astro';
import { base, rules, locales } from '../src/site.mjs';
import { image, pages } from './check.mjs';

function files(dir, prefix = '') {
  const stat = lstatSync(dir);
  assert(stat.isDirectory(), 'Expected a real directory: ' + dir);
  return readdirSync(dir).flatMap(name => {
    const path = dir + '/' + name;
    const entry = lstatSync(path);
    if (entry.isDirectory()) return files(path, prefix + name + '/');
    assert(entry.isFile() && entry.nlink === 1, 'Unsupported file or link: ' + path);
    return prefix + name;
  });
}

function elements(node) {
  return [node, ...(node.childNodes ?? []).flatMap(elements)];
}

const favicon = 'favicon.svg';
const assets = [image, favicon].sort();
const expected = [...pages.map(path => path + 'index.html'), ...assets].sort();
assert.deepEqual(files('dist').sort(), expected, 'Unexpected or missing output files');
assert.deepEqual(files('public').sort(), assets, 'Unreviewed public files');

const hash = createHash('sha256');
for (const file of expected) {
  const data = readFileSync('dist/' + file);
  hash.update(file).update('\0').update(data).update('\0');
  if (assets.includes(file)) {
    assert.deepEqual(data, readFileSync('public/' + file), 'Changed static image');
    continue;
  }

  const page = rules.find(item => item.path + 'index.html' === file);
  const html = data.toString('utf8');
  const nodes = elements(parse(html));
  const attr = (tag, name) => nodes.filter(n => n.tagName === tag)
    .map(n => n.attrs.find(a => a.name === name)?.value);
  assert.deepEqual(attr('html', 'lang'), [page?.lang ?? 'en'], file);
  const links = nodes.filter(n => n.tagName === 'link');
  assert.deepEqual(links.map(n => Object.fromEntries(n.attrs.map(a => [a.name, a.value]))),
    [{ rel: 'icon', type: 'image/svg+xml', href: base + favicon }], 'Unexpected link in ' + file);
  assert.equal(links[0].parentNode.tagName, 'head', 'Favicon outside head in ' + file);
  assert.deepEqual(attr('img', 'src'), [base + image], file);
  assert.deepEqual(attr('a', 'href').sort(), pages.map(path => base + path).sort(), file);
  assert(html.includes((page?.copy ?? locales.en).preview), 'Missing translation in ' + file);
  assert(!nodes.some(n => ['script', 'iframe', 'form', 'base'].includes(n.tagName)),
    'Unexpected external content in ' + file);
}

// Serve the built HTML, with no development server or SPA fallback.
const server = await preview({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
try {
  const origin = 'http://127.0.0.1:' + server.port + base;
  for (const path of [...pages, ...assets]) {
    const isAsset = assets.includes(path);
    const file = isAsset ? path : path + 'index.html';
    const urls = path.endsWith('/') ? [path, path.slice(0, -1)] : [path];
    for (const url of urls) {
      const response = await fetch(origin + url);
      assert.equal(response.status, 200, base + url);
      assert(response.headers.get('content-type')?.startsWith(isAsset ? 'image/svg+xml' : 'text/html'));
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), readFileSync('dist/' + file), url);
    }
  }
  for (const path of ['missing/', 'documents/', 'resources/', 'package.json', '.git/config']) {
    assert.equal((await fetch(origin + path)).status, 404, path);
  }
  if (process.platform === 'linux') {
    for (const path of ['EN/labyrinth/rules/', 'assets/Probe.svg', 'Favicon.svg']) {
      assert.equal((await fetch(origin + path)).status, 404, path);
    }
  }
  console.log('Verified', process.platform, base, expected, 'sha256', hash.digest('hex'));
} finally {
  await server.stop();
}
