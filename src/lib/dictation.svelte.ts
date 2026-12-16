import { canDictate, dictate, type Dictation as Running } from './speech.ts'

// dictation into a field: whether it can (a language to listen in), whether it's listening, and what it
// tells meanwhile: the language and whether it stays on the device, or a hint for a few seconds
const HINT = 5000 // ms

export class Dictation {
  ready = $state(false)
  status = $state<{ lang: string; local: boolean } | null>(null)
  hint = $state('')
  #running = $state<Running | null>(null)
  #hinting: ReturnType<typeof setTimeout> | undefined

  get listening() {
    return this.#running !== null
  }

  // whether this browser can dictate (asked once the app runs: it looks at the speech languages)
  check() {
    canDictate().then((ready) => (this.ready = ready))
  }

  // starts listening (the words go to write, after what's there already), or stops
  async toggle(before: string, write: (text: string) => void) {
    if (this.#running) return this.#stop()
    this.#say('')
    const start = before.trim() ? `${before.trim()} ` : ''
    this.#running = await dictate(
      (text) => write(start + text),
      (error) => {
        this.#running = null
        this.status = null
        if (error === 'no-language') this.ready = false
        if (error === 'try again') this.#say('try again')
      },
      (lang, local) => (this.status = { lang, local })
    )
  }

  #stop() {
    this.#running?.stop()
    this.#running = null
    this.status = null
  }

  #say(hint: string) {
    clearTimeout(this.#hinting)
    this.hint = hint
    if (hint) this.#hinting = setTimeout(() => (this.hint = ''), HINT)
  }
}
