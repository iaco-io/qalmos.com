import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    sveltekit({
      adapter: adapter({
        fallback: '404.html'
      })
    })
  ],
  // evolu's sqlite (wasm) must not be pre-bundled by vite's dev server
  optimizeDeps: {
    exclude: ['@evolu/sqlite-wasm', 'kysely']
  }
});
