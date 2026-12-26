<script lang="ts">
  import { pad } from '#lib/dates.ts'
  import Wheel from './Wheel.svelte'

  // a time as HH:MM: each scrolls, or a tap brings up the number keys to type it (the hours, then the
  // minutes); "24h", the whole day, is 00:00
  let { minutes = $bindable() }: { minutes: number } = $props()

  const hour = $derived(Math.floor(minutes / 60))
  const minute = $derived(minutes % 60)
  // the minutes' wheel goes 5 by 5 (a minute typed in between shows over it, as it is)
  const STEP = 5
  const notch = $derived(Math.min(Math.round(minute / STEP), 60 / STEP - 1))

  // typing: the digits so far ("7" is already 07, a minute's "7" 07 too); four, or leaving, sets them
  let keys: HTMLInputElement
  let typed = $state<string | null>(null)
  function type() {
    let digits = keys.value.replace(/\D/g, '')
    if (digits[0] > '2') digits = '0' + digits
    if (digits[2] > '5') digits = digits.slice(0, 2) + '0' + digits.slice(2)
    typed = digits.slice(0, 4)
    keys.value = typed
    if (typed.length === 4) keys.blur()
  }
  function typedIn() {
    if (typed?.length) {
      const [hh, mm] = [typed.slice(0, 2).padEnd(2, '0'), typed.slice(2).padEnd(2, '0')]
      minutes = Math.min(+hh, 23) * 60 + Math.min(+mm, 59)
    }
    typed = null
  }
  const shown = (digits: string) => {
    const all = digits.padEnd(4, '–')
    return `${all.slice(0, 2)}:${all.slice(2)}`
  }

  // unticking the whole day: the next full hour
  const nextHour = () => ((new Date().getHours() + 1) % 24 || 1) * 60
</script>

<div class="time">
  <label class="day">
    <input
      type="checkbox"
      checked={minutes === 0}
      onchange={(event) => (minutes = event.currentTarget.checked ? 0 : nextHour())}
    />
    24h
  </label>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (the input inside is the keyboard's way in) -->
  <div class="hhmm" class:whole={minutes === 0} onclick={() => keys.focus()}>
    <Wheel count={24} bind:value={() => hour, (value) => (minutes = value * 60 + minute)} text={pad} />
    <span class="colon">:</span>
    <Wheel
      count={60 / STEP}
      bind:value={() => notch, (value) => (minutes = hour * 60 + value * STEP)}
      text={(value) => pad(value * STEP)}
    />
    {#if typed !== null}<span class="typing">{shown(typed)}</span>
    {:else if minute % STEP}<span class="typing between">{pad(hour)}:{pad(minute)}</span>{/if}
    <input
      class="keys"
      inputmode="numeric"
      autocomplete="off"
      aria-label="time, as hhmm"
      bind:this={keys}
      onfocus={() => ((keys.value = ''), (typed = ''))}
      oninput={type}
      onblur={typedIn}
    />
  </div>
</div>

<style>
  .time {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-4);
  }

  .day {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    color: var(--text-muted);
  }

  .day input {
    width: 1.2rem;
    height: 1.2rem;
    margin: 0;
    accent-color: var(--accent);
  }

  .hhmm {
    --row: 26px;
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 1.4rem;
    font-variant-numeric: tabular-nums;
    font-feature-settings: 'case';
  }

  /* the middle row: the time picked */
  .hhmm::before {
    position: absolute;
    inset: calc(var(--row) * 0.75) -0.4rem auto;
    height: var(--row);
    border-radius: 0.6rem;
    background: color-mix(in srgb, var(--accent) 14%, transparent);
    content: '';
  }

  .hhmm.whole {
    color: var(--text-muted);
  }

  .colon {
    position: relative;
  }

  /* what's typed so far, over the middle row */
  .typing {
    position: absolute;
    inset: calc(var(--row) * 0.75) -0.4rem auto;
    height: var(--row);
    border-radius: 0.6rem;
    background: var(--surface);
    box-shadow: inset 0 0 0 1.5px var(--accent);
    line-height: var(--row);
    text-align: center;
  }

  /* a minute typed between the wheel's: as it is, on the middle row */
  .typing.between {
    background: var(--surface);
    box-shadow: none;
  }

  /* the number keys' way in: there, but unseen */
  .keys {
    position: absolute;
    inset: 0;
    opacity: 0;
    pointer-events: none;
    font-size: 16px; /* (smaller, and ios zooms in) */
  }
</style>
