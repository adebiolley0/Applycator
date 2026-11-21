/// <reference types="vitest/config" />
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Writes sw.js with the list of built files, so the web app can open without a connection.
 * The phone apps do not use it (their files ship inside the app).
 */
function serviceWorker(): Plugin {
  return {
    name: 'applycator-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map'));
      // Needed to start the app at all; the rest is fetched in the background.
      const core = ['./', ...files.filter((f) => /^assets\/index-.*\.(js|css)$/.test(f) || /instrument-(serif|sans)-latin-(400|wght)-normal.*\.woff2$/.test(f)).map((f) => `./${f}`)];
      const rest = files.filter((f) => !core.includes(`./${f}`) && f !== 'index.html').map((f) => `./${f}`);
      const version = createHash('sha256').update(files.join('|')).digest('hex').slice(0, 12);
      const template = readFileSync(new URL('./src/sw.template.js', import.meta.url), 'utf8');
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template.replace("'__VERSION__'", JSON.stringify(version)).replace("'__CORE__'", JSON.stringify(core)).replace("'__REST__'", JSON.stringify(rest)),
      });
    },
  };
}

const backend = process.env.APPLYCATOR_SERVER ?? 'http://localhost:8787';

export default defineConfig({
  base: './',
  plugins: [react(), serviceWorker()],
  server: {
    // The API contract in ../shared is imported by the app.
    fs: { allow: ['..'] },
    // While developing, the app and the API appear under one address, like in production.
    proxy: { '/v1': backend, '/dev': backend, '/healthz': backend },
  },
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
  test: { environment: 'jsdom', include: ['src/**/*.test.ts'] },
});
