import { atom } from 'nanostores'

import type { Session } from '@/features/api/data-access/api-types'
import { appStorage } from '@/features/core/data-access/app-storage'

const SESSION_KEY = 'exit-alarm:session'

function load(): Session | null {
  try {
    const raw = appStorage.getString(SESSION_KEY)
    if (!raw) return null
    const s = JSON.parse(raw) as Session
    return Date.parse(s.expiresAt) > Date.now() ? s : null
  } catch {
    return null
  }
}

// The backend session from a verified Sign-In with Solana (PRD §8). Persisted so the
// watch list survives restarts; cleared on sign-out or when the backend says 401.
export const $session = atom<Session | null>(load())

export function setSession(session: Session | null) {
  if (session) appStorage.set(SESSION_KEY, JSON.stringify(session))
  else appStorage.remove(SESSION_KEY)
  $session.set(session)
}
