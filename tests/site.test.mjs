import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkCatalog, checkData } from '../scripts/check.mjs';
import { locales, rules, routes, games, editions } from '../src/site.mjs';

test('rejects a missing language or translation', () => {
  const copy = structuredClone(locales);
  delete copy.uk.rules;
  assert.throws(() => checkData(copy, rules), /Translation keys/);
  delete copy.uk;
  assert.throws(() => checkData(copy, rules), /Required languages/);
  copy.uk = { ...locales.uk, rules: ' ' };
  assert.throws(() => checkData(copy, rules), /Missing translation/);
});

test('rejects missing, duplicate and case-mismatched paths', () => {
  for (const changed of [rules.slice(1), [...rules, rules[0]],
    [{ ...rules[0], path: 'en/Labyrinth/rules/' }, ...rules.slice(1)]]) {
    assert.throws(() => checkData(locales, changed), /Unexpected rules routes/);
  }
});

test('the site root opens the catalog and game links still open Labyrinth', () => {
  const pages = routes();
  const view = path => pages.find(page => page.path === path)?.view;
  for (const path of ['', 'games/']) assert.equal(view(path), 'catalog');
  for (const prefix of ['', 'en/', 'es/', 'uk/'])
    assert.equal(view(prefix + 'labyrinth/'), 'home');
  assert.equal(view('lang/'), 'lang');
  for (const rule of rules) assert.equal(view(rule.path), 'rules');
});

test('a second edition advertises only translations it contains', () => {
  const second = { ...games[0], slug:'test-game', edition:'test-edition' };
  const book = structuredClone(editions[games[0].edition]);
  book.id = second.edition;
  book.languages = ['es'];
  book.translations = { es: book.translations.es };
  const books = { ...editions, [book.id]: book };
  checkCatalog([...games,second], books);
  const pages = routes([...games,second], books);
  assert(pages.some(p => p.path === 'es/test-game/cards/b4/'));
  assert(!pages.some(p => p.path === 'en/test-game/'));
  assert.equal(pages.find(p => p.path === '').view,'catalog');
  for (const slug of ['labyrinth','lang','uk','ua','games','../src','Example'])
    assert.throws(() => checkCatalog([...games, { ...second, slug }], books));
  book.languages.push('uk');
  assert.throws(() => checkCatalog([...games, second],books), /Missing language/);
});

test('rejects missing rooms, descriptions, invalid positions and effects', () => {
  for (const change of [
    b => delete b.cards.B4,
    b => delete b.translations.uk.text.B4,
    b => b.cards.A1.cell = '4,0',
    b => b.cards.D5.effect = 'missing',
    b => b.chapters.effects.push('B4'),
  ]) {
    const books = structuredClone(editions);
    change(books[games[0].edition]);
    assert.throws(() => checkCatalog(games,books));
  }
});
