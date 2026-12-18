import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkData } from '../scripts/check.mjs';
import { locales, rules } from '../src/site.mjs';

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
