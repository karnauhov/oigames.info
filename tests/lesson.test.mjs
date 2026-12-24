import { test } from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../src/lesson/catalog.json' with { type: 'json' };
import scenes from '../src/lesson/web/chapters.json' with { type: 'json' };
import { editions } from '../src/site.mjs';

const book = editions[catalog.edition];

test('the published chapter links use the approved YouTube seconds', () => {
  assert.equal(catalog.youtube.videoId, 'PPm6XaXWAHo');
  assert.deepEqual(catalog.chapters.map(c => c.seek), [0,38,66,118,141,186,219,232,286,311,360]);
  assert.deepEqual(catalog.chapters.map(c => c.start), [0,38,66.5,118.5,141.5,186.3,218.8,232.3,286.8,311.3,360.3]);
  for (const [lang,id] of Object.entries(catalog.youtube.byLanguage)) {
    assert(book.languages.includes(lang));
    assert.match(id, /^[a-zA-Z0-9_-]{11}$/);
  }
  for (const c of catalog.chapters) {
    for (const lang of book.languages) assert(c[lang].trim());
    if (c.card) assert(book.cards[c.card]);
    assert(scenes.some(s => s.time === c.start));
  }
});

test('lesson scenes and named examples resolve to real rules and cards', () => {
  assert.equal(scenes.length,47);
  const keys = Object.values(book.chapters).flat();
  let last = -1;
  for (const s of scenes) {
    assert(s.time > last && s.time < catalog.duration);
    last = s.time;
    if (s.path.includes('/rules/')) assert(keys.includes(s.rule));
    const room = s.path.match(/\/cards\/([a-g][0-6])\/$/)?.[1];
    if (room) assert(book.cards[room.toUpperCase()]);
  }
  for (const [rule,example] of Object.entries(catalog.examples)) {
    assert(keys.includes(rule) && keys.includes(example));
    assert(scenes.some(s => s.rule === example));
    for (const lang of book.languages) assert(book.translations[lang].text[example].short.trim());
  }
  assert.deepEqual(Object.keys(catalog.rules).sort(),Object.keys(book.chapters).sort());
  for (const [code,t] of Object.entries(catalog.rooms)) {
    assert(book.cards[code]);
    assert(scenes.some(s => s.time === t));
  }
});
