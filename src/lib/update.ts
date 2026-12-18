import { version } from '$app/env'

// the service worker's address carries its version: a new version is a new address, which no cache
// (the phone's or Cloudflare's) can answer with the old file
const worker = (of: string) => `./service-worker.js?v=${of}`

/**
 * on start: a new version that's ready takes over right away (one quiet reload); otherwise
 * the app looks for a newer one, which installs in the background for the next start
 */
export async function onStart() {
  const sw = navigator.serviceWorker
  if (!sw) return
  const registration = await sw.getRegistration()
  if (!registration) return void sw.register(worker(version), { type: 'module' })
  if (registration.waiting && registration.active) return takeOver()
  checkForUpdate().catch(() => {})
}

/** the new version, ready, takes over: the app opens again in it (one quiet reload) */
export async function takeOver() {
  const sw = navigator.serviceWorker
  const waiting = (await sw?.getRegistration())?.waiting
  if (!sw || !waiting) return
  sw.addEventListener('controllerchange', () => location.reload(), { once: true })
  waiting.postMessage('take over')
}

/** asks the server itself (past every cache) for the deployed version, and installs it if it's newer */
export async function checkForUpdate(): Promise<'ready' | 'latest'> {
  const sw = navigator.serviceWorker
  const response = await fetch(`./_app/version.json?t=${Date.now()}`, { cache: 'no-store' })
  const deployed: string = (await response.json()).version
  const registration = await sw?.getRegistration()
  if (!sw || !registration) return 'latest'
  if (registration.waiting) return 'ready'
  if (deployed === version) return 'latest'

  const updated = await sw.register(worker(deployed), { type: 'module' })
  const next =
    updated.installing ??
    updated.waiting ??
    (await new Promise<ServiceWorker | null>((found) => {
      updated.addEventListener('updatefound', () => found(updated.installing), { once: true })
      setTimeout(() => found(null), 15_000)
    }))
  if (next && next.state !== 'installed') {
    await new Promise<void>((done) =>
      next.addEventListener('statechange', () => ['installed', 'redundant'].includes(next.state) && done())
    )
  }
  return updated.waiting ? 'ready' : 'latest'
}
