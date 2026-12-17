// made-up numbers, until there's real data behind them: everything here is to be replaced
// (buttons that do nothing yet are marked in their components: the editor's text-style and "more" buttons,
// chronos' new-timer button, and its chip and the editor's timer, both at 00:00)

const random = (below: number) => Math.floor(Math.random() * below)
const pick = <T>(items: T[]) => items[random(items.length)]

// sleep, as a share of the day: 29–38% (7–9 hours) is healthy; or a warning, half of the time
export const SLEEP: number | 'warning' = Math.random() < 0.5 ? 'warning' : 29 + random(10)

// exercise: none, coming up, done (as a share of the day, 1–9%), or a warning
export const EXERCISE: 'none' | 'soon' | number | 'warning' = pick(['none', 'soon', 1 + random(9), 'warning'])

// nutrition: fiber, carbs, protein and fat, each 0 (none yet), 1 (low), 2 (fair) or 3 (good)
export const NUTRIENTS = Array.from({ length: 4 }, () => random(4))

// chronos' timers: a name, and the time it ran today
export const TIMERS = [
  { name: '💪 gym', minutes: 64 },
  { name: '🐢 qalmos', minutes: 208 },
  { name: '👨‍💻 T', minutes: 409 },
  { name: '😴 sleep', minutes: 462 },
  { name: '🧘‍♂️ meditation', minutes: 20 }
]

// an entry's reminder: so many minutes before, that as a share of the day, and how many more reminders
export const REMINDER = { minutes: 15, share: 1, more: 2 }

// the me page: who, a few body numbers, notes and their notebooks
export const USER = { name: 'ann', initial: 'a' }

export const BIODATA = [
  { label: 'age', value: '36' },
  { label: 'height', value: '1.78', unit: 'm' },
  { label: 'weight', value: '72', unit: 'kg' },
  { label: 'resting heart', value: '58', unit: 'bpm' },
  { label: 'sleep', value: '7:40', unit: 'avg' },
  { label: 'steps', value: '8.2k', unit: 'avg' },
  { label: 'chronotype', value: '🌙 night' },
  { label: 'water', value: '1.9', unit: 'l/day' }
]

export const NOTEBOOKS = [
  { mark: '🌱', color: 'var(--green)' },
  { mark: '📚', color: 'var(--blue)' },
  { mark: 'NO', color: 'var(--red)' },
  { mark: '🍳', color: 'var(--orange)' },
  { mark: '✈️', color: 'var(--purple)' },
  { mark: 'Q', color: 'var(--yellow)' },
  { mark: '🎵', color: 'var(--mint)' },
  { mark: '💪', color: 'var(--blue)' },
  { mark: '🧘', color: 'var(--orange)' },
  { mark: 'DE', color: 'var(--purple)' },
  { mark: '🏠', color: 'var(--red)' },
  { mark: '💼', color: 'var(--green)' },
  { mark: '🎨', color: 'var(--yellow)' },
  { mark: '📷', color: 'var(--mint)' },
  { mark: '🌍', color: 'var(--blue)' },
  { mark: 'IA', color: 'var(--orange)' },
  { mark: '🍷', color: 'var(--purple)' },
  { mark: '🐾', color: 'var(--red)' },
  { mark: '📝', color: 'var(--green)' },
  { mark: '🎮', color: 'var(--yellow)' },
  { mark: 'SV', color: 'var(--mint)' },
  { mark: '🌙', color: 'var(--blue)' },
  { mark: '🧠', color: 'var(--orange)' },
  { mark: '🎁', color: 'var(--purple)' },
  { mark: '⚽', color: 'var(--red)' },
  { mark: 'FR', color: 'var(--green)' }
]

export const NOTES = [
  {
    title: 'morning routine',
    text: 'wake without the phone, water first, 10 min of breathing, then a slow walk around the block'
  },
  { title: 'books to read', text: 'the overstory, braiding sweetgrass, four thousand weeks, the comfort crisis' },
  { title: 'norsk words', text: 'koselig: cosy. friluftsliv: open-air living. dugnad: doing a shared job together' },
  {
    title: 'tofu scramble',
    text: 'firm tofu, turmeric, kala namak, nutritional yeast, spinach at the end, black pepper'
  },
  { title: 'lofoten trip', text: 'june or september, rent a car in svolvær, hike reinebringen early, ferry from bodø' },
  { title: 'app ideas', text: 'chronos timers that start from an entry; biodata from health; notebooks like folders' },
  { title: 'gift ideas', text: 'a plant, a handmade mug, a long walk and dinner, a good notebook' },
  { title: 'gym plan', text: 'mon push, wed pull, fri legs, stretch after, sleep before anything else' },
  { title: 'plants to repot', text: 'monstera in march, the pothos when its roots show, new soil for the basil' },
  { title: 'quotes', text: 'slow is smooth, smooth is fast. the obstacle is the way. less, but better' },
  { title: 'sunday market', text: 'oat milk, rye bread, lingonberries, tofu, oats, apples, dark chocolate' },
  { title: 'video ideas', text: 'a calm morning in oslo; my phone-free evenings; how I plan a week with qalmos' }
]
