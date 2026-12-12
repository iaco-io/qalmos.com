import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    sveltekit({
      adapter: adapter({
        fallback: '404.html'
      }),
      // the app registers its service worker itself (src/lib/update.ts), with its version in the address
      serviceWorker: { register: false }
    })
  ],
  // the version shown in the app: the deploy's number (GitHub Actions run), or "dev" locally
  define: {
    __VERSION__: JSON.stringify(process.env.GITHUB_RUN_NUMBER ?? 'dev')
  },
  // evolu's sqlite (wasm) must not be pre-bundled by vite's dev server
  optimizeDeps: {
    exclude: ['@evolu/sqlite-wasm', 'kysely']
  }
});
