import assert from 'node:assert/strict';
import { locales, rules } from '../src/site.mjs';

// Independent contract for the small set of URLs supported by this build.
export const pages = ['', 'lang/', 'en/labyrinth/rules/', 'es/labyrinth/rules/', 'uk/labyrinth/rules/'];
export const image = 'assets/probe.svg';

export function checkData(translations, routes) {
  assert.deepEqual(Object.keys(translations).sort(), ['en', 'es', 'uk'], 'Required languages');
  for (const [lang, copy] of Object.entries(translations)) {
    assert.deepEqual(Object.keys(copy).sort(), ['language', 'preview', 'rules'], 'Translation keys: ' + lang);
    for (const [key, value] of Object.entries(copy)) {
      assert(typeof value === 'string' && value.trim(), 'Missing translation: ' + lang + '.' + key);
    }
  }
  assert.deepEqual(routes.map(item => item.path).sort(), pages.slice(2), 'Unexpected rules routes');
  for (const { game } of routes) assert(game.name?.trim(), 'Missing game name');
}

checkData(locales, rules);
