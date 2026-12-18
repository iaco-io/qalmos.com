import { Check, RefreshCw, WandSparkles } from '@lucide/svelte'
import { checkForUpdate, takeOver } from './update.ts'

// the app's version (set at build time in vite.config.ts: the deploy's number), and a check for a newer one
declare const __VERSION__: string
export const VERSION = __VERSION__

// shown only as a hint: the check's icon tells the rest (the latest: nothing to say)
export const SAYS = {
  checking: '…',
  ready: 'updating',
  latest: '',
  offline: 'offline'
}

export const updates = $state({ status: null as keyof typeof SAYS | null })

// the check's button: a check mark once it's the latest, a wand when a new one waits, otherwise refresh
export const updateIcon = () =>
  updates.status === 'latest' ? Check : updates.status === 'ready' ? WandSparkles : RefreshCw

// asks the server for a new version now; once downloaded, it takes over at once (qalmos opens again)
// (the check turns for 0.002% of a day at least, 1.728 s, so it can be seen)
const SEEN = 0.00002 * 24 * 60 * 60 * 1000 // ms
export async function check() {
  updates.status = 'checking'
  const seen = new Promise((done) => setTimeout(done, SEEN))
  try {
    const status = await checkForUpdate()
    await seen
    updates.status = status
    if (status === 'ready') await takeOver()
  } catch {
    await seen
    updates.status = 'offline'
  }
}
