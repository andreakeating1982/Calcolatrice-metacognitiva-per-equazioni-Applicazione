/* Build indipendente per un Web Service Node su Render.
 * La build Cloudflare (vite.config.ts) rimane quella dell'app pubblicata.
 * Mai usare entrambi gli adattatori nella stessa build. */
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import { defineConfig } from 'vite';

const inProject = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  server: { allowedHosts: true },
  resolve: {
    tsconfigPaths: true,
    alias: [
      // Gli stessi server-only del progetto leggono le variabili da Render.
      // L'alias non è applicato alla build Cloudflare né al codice client.
      { find: /^cloudflare:workers$/, replacement: inProject('./src/lib/renderEnv.server.ts') },
      // A seconda dell'importatore il modulo database usa l'alias @ o ./.
      { find: /^@\/lib\/db\.server$/, replacement: inProject('./src/lib/dbRender.server.ts') },
      { find: /^\.\/db\.server$/, replacement: inProject('./src/lib/dbRender.server.ts') },
      { find: /^onnxruntime-web$/, replacement: 'onnxruntime-web/wasm' },
    ],
  },
  environments: {
    ssr: {
      build: {
        minify: true,
        sourcemap: false,
        rollupOptions: { input: inProject('./server.render.ts') },
      },
    },
  },
  plugins: [
    tailwindcss(),
    // SSR per ogni richiesta; nessuna variabile segreta viene prerenderizzata.
    tanstackStart({ prerender: { enabled: false } }),
    react(),
    nitro({
      preset: 'render-com',
      routeRules: {
        '/fonts/**': { headers: { 'Access-Control-Allow-Origin': '*' } },
      },
    }),
  ],
});

