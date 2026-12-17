import { checkForUpdate } from './update.ts'

// the app's version (set at build time in vite.config.ts: the deploy's number), and a check for a newer one
declare const __VERSION__: string
export const VERSION = __VERSION__

// shown only as a hint (the version itself just gets a * when a new one waits)
export const SAYS = {
  checking: 'checking…',
  ready: 'new version ready: close qalmos and open it again',
  latest: 'this is the latest version',
  offline: "couldn't check, try again online"
}

export const updates = $state({ status: null as keyof typeof SAYS | null })

// asks the server for a new version now; once downloaded, it takes over the next time qalmos opens
export async function check() {
  updates.status = 'checking'
  try {
    updates.status = await checkForUpdate()
  } catch {
    updates.status = 'offline'
  }
}
