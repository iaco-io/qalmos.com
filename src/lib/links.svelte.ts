// where a web link opens. on an iPhone or iPad, a real browser, picked once and kept on this device (an
// installed app would show links in its own small one, and a web app can't ask which browsers are there)

import { keep, read } from './stored.ts'

const SCHEMES = {
  orion: (href: string) => `orion://open-url?url=${encodeURIComponent(href)}`,
  firefox: (href: string) => `firefox://open-url?url=${encodeURIComponent(href)}`,
  brave: (href: string) => `brave://open-url?url=${encodeURIComponent(href)}`,
  safari: (href: string) => `x-safari-${href}`
}
export type Browser = keyof typeof SCHEMES | 'default' // default: as any other link (the phone's own way)

const KEY = 'browser'
const apple = typeof navigator !== 'undefined' && /iPhone|iPad/.test(navigator.userAgent)

// the link waiting for a browser to be picked
export const picking = $state({ href: null as string | null })

const open = (href: string, browser: Browser) =>
  browser === 'default' ? window.open(href, '_blank', 'noopener') : (location.href = SCHEMES[browser](href))

export function openLink(href: string) {
  if (!apple || !/^https?:/.test(href)) return void window.open(href, '_blank', 'noopener')
  const browser = read(KEY)
  if (browser === 'default' || (browser && browser in SCHEMES)) open(href, browser as Browser)
  else picking.href = href
}

export function pick(browser: Browser) {
  keep(KEY, browser)
  if (picking.href) open(picking.href, browser)
  picking.href = null
}
