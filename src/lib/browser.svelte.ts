// where a web link opens. on an iPhone or iPad, a real browser, picked once and kept on this device (an
// installed app would show links in its own small one, and a web app can't ask which browsers are there)

const SCHEMES = {
  firefox: (href: string) => `firefox://open-url?url=${encodeURIComponent(href)}`,
  brave: (href: string) => `brave://open-url?url=${encodeURIComponent(href)}`,
  safari: (href: string) => `x-safari-${href}`
}
export type Browser = keyof typeof SCHEMES

const KEY = 'browser'
const apple = typeof navigator !== 'undefined' && /iPhone|iPad/.test(navigator.userAgent)

// the link waiting for a browser to be picked
export const picking = $state({ href: null as string | null })

export function openLink(href: string) {
  if (!apple || !/^https?:/.test(href)) return void window.open(href, '_blank', 'noopener')
  const browser = localStorage.getItem(KEY)
  if (browser && browser in SCHEMES) location.href = SCHEMES[browser as Browser](href)
  else picking.href = href
}

export function pick(browser: Browser) {
  localStorage.setItem(KEY, browser)
  if (picking.href) location.href = SCHEMES[browser](picking.href)
  picking.href = null
}
