import { self } from '$app/service-worker';
import { immutable, assets } from '$app/manifest';
import { version } from '$app/env';

const CACHE = `qalmos-${version}`;
const SHELL = 'index.html';
const PRECACHE = [...immutable, ...assets].map((file) => file.path).concat(SHELL);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const sameOrigin = new URL(request.url).origin === self.location.origin;

  if (request.method === 'GET' && sameOrigin) {
    event.respondWith(respond(request));
  }
});

async function respond(request: Request): Promise<Response> {
  const cache = await caches.open(CACHE);

  if (request.mode === 'navigate') {
    try {
      return await fetch(request);
    } catch {
      return (await cache.match(SHELL)) ?? Response.error();
    }
  }

  return (await cache.match(request)) ?? fetch(request);
}
