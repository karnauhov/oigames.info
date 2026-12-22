import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { locales, games, editions, routes, rules } from '../src/site.mjs';

const codes = [...'ABCDEFG'].flatMap(letter => Array.from('0123456', n => letter + n));
const languages = ['en','es','uk'];
const fixed = ['','lang/','games/','labyrinth/','rules/','rules/labyrinth/','ua/labyrinth/','ua/labyrinth/rules/'];
if (process.platform !== 'win32') fixed.push('LANG/','LABYRINTH/');
export const pages = routes().map(p => p.path);
export const image = 'assets/probe.svg';
export const assets = ['favicon.png','guide.css','guide.js',
  'catalog.css','art/portal-1200.webp','art/portal-2400.webp',
  'art/youtube.png','art/instagram.png','art/x.svg',
  ...['cormorantgaramond','grenzegotisch'].flatMap(f => ['fonts/' + f + '.ttf','fonts/' + f + '-OFL.txt']),
  ...[...codes,'back','heroes','leather','map','oi','paper'].map(f => 'art/' + f + '.webp'),
  ...['die','directions','easy','hard','languages','ornament'].map(f => 'art/' + f + '.svg')];

function strings(values, message) {
  for (const value of values) assert(typeof value === 'string' && value.trim(), message);
}
export function checkData(translations, entries) {
  assert.deepEqual(Object.keys(translations).sort(), languages, 'Required languages');
  for (const [lang, text] of Object.entries(translations)) {
    assert.deepEqual(Object.keys(text).sort(), Object.keys(locales.en).sort(), 'Translation keys ' + lang);
    strings(Object.values(text).flat(), 'Missing translation ' + lang);
    for (const k of ['instructions','titles']) assert.equal(text[k].length, 11, lang + ' ' + k);
  }
  assert.deepEqual(entries.map(r => r.path).sort(),
    languages.map(l => l + '/labyrinth/rules/'), 'Unexpected rules routes');
}
export function checkCatalog(catalog, books) {
  const names = new Set([...languages, 'ua','lang','games','assets','art','fonts','rules','sitemap','_astro']);
  for (const game of catalog) {
    assert(/^[a-z][a-z0-9-]*$/.test(game.slug) && !names.has(game.slug), 'Reserved or duplicate slug');
    names.add(game.slug);
    const book = books[game.edition];
    assert(book && book.id === game.edition && book.languages.length, 'Invalid edition');
    assert(assets.includes('art/' + game.cover), 'Invalid cover');
    if (game.banner) {
      for (const name of [game.banner, game.bannerLarge])
        assert(assets.includes('art/' + name), 'Invalid catalog image');
    }
    const keys = Object.values(book.chapters).flat();
    assert.equal(new Set(keys).size, keys.length, 'Duplicate rule');
    for (const lang of book.languages) {
      const copy = book.translations[lang];
      assert(locales[lang] && copy, 'Missing language ' + lang);
      strings(Object.keys(book.chapters).map(k => copy.titles[k]), 'Missing chapter ' + lang);
      for (const key of ['BOOK',...keys]) {
        strings([copy.text[key]?.short,copy.text[key]?.full], 'Missing rule ' + lang + '/' + key);
      }
    }
    for (const [code,r] of Object.entries(book.cards)) {
      assert(codes.includes(code) && assets.includes('art/' + code + '.webp'), 'Invalid card');
      if (r.effect) {
        assert(book.chapters.effects.includes(r.effect) && keys.includes('SIGN.' + r.sign),'Invalid effect ' + code);
        assert(r.cell ? /^[1-3],[1-3]$/.test(r.cell) : ['C5','G4'].includes(code), 'Invalid cell ' + code);
      } else assert(!r.cell && !r.sign, 'Unexpected effect ' + code);
    }
    if (game.slug === 'labyrinth') assert.deepEqual(Object.keys(book.cards).sort(), codes, 'Missing card');
  }
  const paths = routes(catalog, books).map(p => p.path);
  assert.equal(new Set(paths).size, paths.length, 'Duplicate path');
  for (const path of fixed) assert(paths.includes(path), 'Missing route ' + path);
}
checkData(locales, rules);
checkCatalog(games, editions);
for (const asset of assets) assert(existsSync('public/' + asset), 'Missing asset ' + asset);
