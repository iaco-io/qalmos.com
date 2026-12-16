import { self } from '$app/service-worker'
import { immutable, assets } from '$app/manifest'
import { version } from '$app/env'

const CACHE = `qalmos-${version}`
const SHELL = './' // the app's own address (cloudflare sends index.html there, and a redirect can't answer a page)
// every file, but _headers: cloudflare's caching rules, which it reads and never serves
const PRECACHE = [...immutable, ...assets]
  .map((file) => file.path)
  .filter((path) => path !== '_headers')
  .concat(SHELL)

// a new version installs in the background and waits: it takes over the next time the app opens
// (not while it runs, so the open app keeps all of its own files)
self.addEventListener('install', (event) => {
  // every file straight from the network, never an old copy from the phone's cache
  const fresh = PRECACHE.map((path) => new Request(path, { cache: 'reload' }))
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(fresh)))
})

// asked by the app as it starts (never while it runs): the waiting version takes over now
self.addEventListener('message', (event) => {
  if (event.data === 'take over') self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const sameOrigin = new URL(request.url).origin === self.location.origin

  if (request.method === 'GET' && sameOrigin) {
    event.respondWith(respond(request))
  }
})

async function respond(request: Request): Promise<Response> {
  const cache = await caches.open(CACHE)

  // opening the app doesn't wait for the network: the stored page shows at once (the app routes itself)
  if (request.mode === 'navigate') {
    return (await cache.match(SHELL)) ?? fetch(request)
  }

  // (whatever a server says the file varies by: a stored file is the file)
  return (await cache.match(request, { ignoreVary: true })) ?? fetch(request)
}
