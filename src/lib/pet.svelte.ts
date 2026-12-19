// the pet: one capybara, wherever it shows (the agenda, care): its place and what it does are shared,
// and it lives (ticks) only while some page shows it

// the scene is 100 units wide and the capybara 32; it moves 1 unit per tick
export const WORLD = 100
export const SIZE = 32
const TICK = 150 // ms
const WANDER = 0.03 // chance per idle tick of strolling somewhere new
const IDLE_MAX = 4000 / TICK // it never stands still for more than 4 s

const clamp = (x: number) => Math.min(Math.max(Math.round(x), 0), WORLD - SIZE)

export const pet = $state({
  x: clamp((WORLD - SIZE) / 2),
  target: null as number | null,
  facing: -1, // the drawings face left
  frame: 0
})
let still = 0 // ticks spent standing still

function tick() {
  pet.frame++
  if (pet.target === null) {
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

// sent walking to a point of the scene (0 to 1 across)
export const walkTo = (at: number) => (pet.target = clamp(at * WORLD - SIZE / 2))
