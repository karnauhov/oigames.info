import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import pkg from '../package.json' with { type: 'json' };
import { pages, image } from './check.mjs';

// Public previews must stay out of search indexes. Stable content must retire the probe.
if (pkg.version.includes('-')) {
  for (const page of pages) {
    const html = readFileSync('dist/' + page + 'index.html', 'utf8');
    assert.match(html, /<meta name="robots" content="noindex,nofollow"\s*\/?>/,
      'Missing preview robots directive on /' + page);
  }
} else {
  assert(!existsSync('dist/' + image), 'Remove the test image for stable releases');
  assert(!existsSync('src/components/Preview.astro'), 'Remove the preview for stable releases');
}
