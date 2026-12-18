import { keep, read } from './stored.ts'

// whether the welcome (and its pages) has been gone through, kept on the device: done, asked for again
// (it then shows at every start until it's done), or not known (the database tells)
const WELCOMED = 'qalmos-started'
export const welcomed = () => (({ '1': 'done', '0': 'again' }) as const)[read(WELCOMED) ?? ''] ?? null
export const welcomeDone = () => keep(WELCOMED, '1')
export const welcomeAgain = () => keep(WELCOMED, '0')
