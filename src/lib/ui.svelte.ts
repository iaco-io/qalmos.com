import { on } from 'svelte/events'
import type { FolderId, List } from './data.svelte.ts'
import { addDays, sameDay, startOfDay } from './dates.ts'
import { keep, read } from './stored.ts'

const startOfToday = () => startOfDay(new Date())

// the list the agenda shows instead of a day (inbox, trash, a folder), or none;
// overdue: today's place shows the open entries left on earlier days
export const view = $state<{ list: List | null; overdue: boolean }>({ list: null, overdue: false })

// the notebook the me page shows (new notes go into it), kept for next time
const NOTEBOOK = 'qalmos-notebook'
const notebook = $state({ id: read(NOTEBOOK) as FolderId | null })
export const shownNotebook = {
  get id() {
    return notebook.id
  },
  set id(id: FolderId | null) {
    notebook.id = id
    keep(NOTEBOOK, id)
  }
}

// how much of the screen the phone's keyboard covers (under it, the editor's page goes on)
export const keyboard = $state({ height: 0 })

// the search bar above the list: shown or not, and what's typed in it (3 characters or more search)
export const search = $state({ open: false, text: '' })
// the me page's own, for its notes
export const noteSearch = $state({ open: false, text: '' })
export const SEARCH_FROM = 3

// today, and the day the agenda is showing (ui state only, nothing is saved)
export const day = $state({ today: startOfToday(), selected: startOfToday() })

export function shiftDay(delta: number) {
  day.selected = addDays(day.selected, delta)
}

export function shiftMonth(delta: number) {
  const { selected } = day
  const year = selected.getFullYear()
  const month = selected.getMonth() + delta
  const lastDay = new Date(year, month + 1, 0).getDate()
  day.selected = new Date(year, month, Math.min(selected.getDate(), lastDay))
}

// keeps day.today right: at midnight and whenever the app comes back to the foreground;
// if today was selected, the selection moves on with it. returns a cleanup
export function keepToday() {
  let timer: ReturnType<typeof setTimeout>

  const update = () => {
    const today = startOfToday()
    if (!sameDay(today, day.today)) {
      if (sameDay(day.selected, day.today)) day.selected = today
      day.today = today
    }
    const midnight = addDays(today, 1)
    clearTimeout(timer)
    timer = setTimeout(update, midnight.getTime() - Date.now() + 1000)
  }

  const visible = () => !document.hidden && update()

  update()
  const off = on(document, 'visibilitychange', visible)
  return () => {
    clearTimeout(timer)
    off()
  }
}
