import { useStore } from '@nanostores/react'
import { atom, onMount } from 'nanostores'
import { AppState } from 'react-native'

const TICK_MS = 30_000

// One shared clock for "2m ago" labels. Without it a label is computed once and then frozen
// until its data changes, so a sale could read "0s ago" ten minutes later.
const $now = atom(Date.now())

onMount($now, () => {
  const tick = () => $now.set(Date.now())
  tick()
  const timer = setInterval(tick, TICK_MS)
  const sub = AppState.addEventListener('change', (state) => state === 'active' && tick())
  return () => {
    clearInterval(timer)
    sub.remove()
  }
})

export function useNow(): number {
  return useStore($now)
}
