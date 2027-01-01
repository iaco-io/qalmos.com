// the pet: one, wherever it shows (the agenda, care, focus): its place and what it does are shared,
// and it lives (ticks) only while some page shows it
import { keep, read } from './stored.ts'

// which pet: a turtle (the first one) or a capybara, chosen in the settings, kept on this device
export const KINDS = ['turtle', 'capybara'] as const
export type Kind = (typeof KINDS)[number]
// and over it: nothing, snow (the first) or fireworks
export const SKIES = ['nothing', 'snow', 'fireworks'] as const
export type Sky = (typeof SKIES)[number]
const chosen = read('pet')
const sky = read('sky') ?? (read('snow') === 'off' ? 'nothing' : 'snow') // (snow was once a switch)
export const pets = $state({
  kind: (KINDS.find((kind) => kind === chosen) ?? 'turtle') as Kind,
  sky: (SKIES.find((one) => one === sky) ?? 'snow') as Sky
})
export function choosePet(kind: Kind) {
  pets.kind = kind
  keep('pet', kind)
}
export function chooseSky(sky: Sky) {
  pets.sky = sky
  keep('sky', sky)
}

// its drawings (each 32 × 32, facing left): walking, and standing (played forth and back)
const images = import.meta.glob<string>('./pet/*.png', { eager: true, import: 'default' })
const sprite = (name: string) => images[`./pet/${name}.png`]
export const FRAMES: Record<Kind, { walk: string[]; idle: string[] }> = {
  capybara: {
    walk: [1, 2, 3, 4, 5].map((n) => sprite(`walk-${n}`)),
    idle: [1, 4, 2, 3, 2, 4].map((n) => sprite(`idle-${n}`))
  },
  turtle: {
    walk: [1, 2, 3, 4].map((n) => sprite(`turtle-walk-${n}`)),
    idle: [1, 2, 3, 4, 3, 2].map((n) => sprite(`turtle-idle-${n}`))
  }
}
export const petFrames = () => FRAMES[pets.kind]

// the scene is 100 units wide and the capybara 32; it moves 1 unit per tick
export const WORLD = 100
export const SIZE = 32
const TICK = 150 // ms
const WANDER = 0.03 // chance per idle tick of strolling somewhere new
const IDLE_MAX = 4000 / TICK // it never stands still for more than 4 s
const MEAL = 4000 // ms: a strawberry, eaten in 4 bites
export const BITES = 4

const clamp = (x: number) => Math.min(Math.max(Math.round(x), 0), WORLD - SIZE)

export const pet = $state({
  x: clamp((WORLD - SIZE) / 2),
  target: null as number | null,
  facing: -1, // the drawings face left
  frame: 0,
  bites: null as number | null // eating: the bites taken (0 to 3), else null
})
let still = 0 // ticks spent standing still
let served = 0 // when the meal was served

function tick() {
  pet.frame++
  if (pet.bites !== null) {
    // eating: it stays put, a bite a second, till it's gone
    const bites = Math.floor((Date.now() - served) / (MEAL / BITES))
    pet.bites = bites < BITES ? bites : null
    pet.target = null
    still = 0
  } else if (pet.target === null) {
    if (++still >= IDLE_MAX || Math.random() < WANDER) {
      pet.target = clamp(Math.random() * WORLD)
      still = 0
    }
  } else if (pet.x === pet.target) {
    pet.target = null
  } else {
    pet.facing = Math.sign(pet.target - pet.x)
    pet.x += pet.facing
  }
}

// a page showing it: it ticks while one does (gives what to call once it's gone)
let shown = 0
let timer: ReturnType<typeof setInterval> | undefined
export function showPet() {
  if (shown++ === 0) timer = setInterval(tick, TICK)
  return () => {
    if (--shown === 0) clearInterval(timer)
  }
}

// a strawberry, put in front of it: it stops and eats it (by the scene's edge, it turns round first, so the
// strawberry lands inside)
export function feed() {
  const at = foodAt()
  if (at < 0 || at + FOOD > WORLD) pet.facing = -pet.facing
  pet.target = null
  pet.bites = 0
  served = Date.now()
}

// where the food goes, by its mouth (the food is half its size, and overlaps it a little)
export const FOOD = SIZE / 2
const OVERLAP = 7
export const foodAt = () => (pet.facing < 0 ? pet.x - FOOD + OVERLAP : pet.x + SIZE - OVERLAP)

// sent walking to a point of the scene (0 to 1 across)
export const walkTo = (at: number) => (pet.target = clamp(at * WORLD - SIZE / 2))
