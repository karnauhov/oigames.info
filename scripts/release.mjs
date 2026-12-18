import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import pkg from '../package.json' with { type: 'json' };

// Replace the preview with reviewed content before enabling a stable version.
assert.match(pkg.version, /^\d+\.\d+\.\d+$/, 'Pre-release builds cannot be published');
assert(!existsSync('dist/assets/probe.svg'), 'Remove the test image before publication');
assert(!existsSync('src/components/Preview.astro'), 'Remove the preview before publication');
