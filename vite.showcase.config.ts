import { copyFileSync, createReadStream, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The public design system page, written into the personal website's static files.
// `npm run dev:showcase` serves it live on 5181 instead; the website's dev
// server shows that live copy when it is running (see w3rk17 next.config).
const site = resolve(__dirname, '../w3rk17');
const outDir = resolve(site, 'public/cast-design-system');

export default defineConfig(({ command }) => ({
  // Served live from the project folder, so the page's ../src entry stays inside it.
  root: command === 'serve' ? __dirname : resolve(__dirname, 'showcase'),
  base: command === 'serve' ? '/cast-design-system-live/' : './',
  // Reached through the website's dev server, so updates connect here directly.
  server: { port: 5181, strictPort: true, host: '127.0.0.1', hmr: { host: '127.0.0.1', clientPort: 5181 } },
  publicDir: false,
  plugins: [
    react(),
    {
      // The website passes only the page through; its scripts load straight
      // from this server, so the website's own address rules never touch them.
      name: 'scripts-from-here',
      apply: 'serve',
      transformIndexHtml: {
        order: 'post',
        handler: (html) =>
          html
            .replace(/(src=|from )"\/cast-design-system-live\//g, '$1"http://127.0.0.1:5181/cast-design-system-live/')
            .replace('src="../src/', 'src="http://127.0.0.1:5181/cast-design-system-live/src/'),
      },
    },
    {
      name: 'site-fonts',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const font = req.url?.match(/\/fonts\/(PPMori-(?:Regular|SemiBold)\.otf)/)?.[1];
          if (!font) return next();
          res.setHeader('Content-Type', 'font/otf');
          createReadStream(resolve(site, 'src/fonts', font)).pipe(res);
        });
      },
      closeBundle() {
        mkdirSync(resolve(outDir, 'fonts'), { recursive: true });
        for (const file of ['PPMori-Regular.otf', 'PPMori-SemiBold.otf'])
          copyFileSync(resolve(site, 'src/fonts', file), resolve(outDir, 'fonts', file));
      },
    },
  ],
  build: { outDir, emptyOutDir: true },
}));
