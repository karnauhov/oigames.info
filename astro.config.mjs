import { defineConfig } from 'astro/config';
import { base } from './src/site.mjs';

export default defineConfig({
  output: 'static',
  base,
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  devToolbar: { enabled: false },
});
