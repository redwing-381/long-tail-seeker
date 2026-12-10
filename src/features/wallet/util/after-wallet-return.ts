import { AppState } from 'react-native'

import { ApiError } from '@/features/api/data-access/api-client'

const WAIT_FOR_FOREGROUND_MS = 5000
const RETRY_DELAY_MS = 1200

// Resolves once the app is in the foreground again, or after `timeoutMs`.
export function whenAppActive(timeoutMs = WAIT_FOR_FOREGROUND_MS): Promise<void> {
  if (AppState.currentState === 'active') return Promise.resolve()
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer)
      sub.remove()
      resolve()
    }
    const timer = setTimeout(done, timeoutMs)
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') done()
    })
  })
}

// The wallet answers while it is still on screen, so our app is briefly in the
// background. Android 15+ (strictly on Xiaomi HyperOS) blocks network access for
// background apps, so a request sent at that moment fails before it leaves the phone.
// Wait until we are in front again, and retry once if the network still refused.
export async function afterWalletReturn<T>(request: () => Promise<T>): Promise<T> {
  await whenAppActive()
  try {
    return await request()
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 0) throw e
    await new Promise((r) => setTimeout(r, RETRY_DELAY_MS))
    return await request()
  }
}
