import { copyFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The public design system page, written into the personal website's static files.
const site = resolve(__dirname, '../w3rk17');
const outDir = resolve(site, 'public/portfolio/side-projects/cast/design-system');

export default defineConfig({
  root: resolve(__dirname, 'showcase'),
  base: './',
  publicDir: false,
  plugins: [
    react(),
    {
      name: 'site-fonts',
      closeBundle() {
        mkdirSync(resolve(outDir, 'fonts'), { recursive: true });
        for (const file of ['PPMori-Regular.otf', 'PPMori-SemiBold.otf'])
          copyFileSync(resolve(site, 'src/fonts', file), resolve(outDir, 'fonts', file));
      },
    },
  ],
  build: { outDir, emptyOutDir: true },
});
