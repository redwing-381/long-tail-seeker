import { ApiError } from '@/features/api/data-access/api-client'

// The raw message, for matching (e.g. a cancel) and for logs.
export function formatError(error: unknown) {
  if (error instanceof Error) {
    return error.message
  }
  if (error && typeof error === 'object' && 'message' in error) {
    return String(error.message)
  }
  if (typeof error === 'string' && error.trim().length > 0) {
    return error
  }
  return 'Unknown error'
}

// What the user reads. Server messages are written for people; wallet and RPC
// errors are not, so those become a plain sentence and the raw text goes to the log.
export function friendlyError(error: unknown, fallback = 'That didn’t work. Try again in a moment.') {
  if (error instanceof ApiError) return error.message
  const raw = formatError(error)
  if (__DEV__) console.warn(`[error] ${raw}`)
  if (/timed? ?out|TimeoutException/i.test(raw)) return 'Your wallet took too long to answer. Open it and try again.'
  if (/no (compatible |installed )?wallet|ActivityNotFound|not installed/i.test(raw))
    return 'No Solana wallet app found. Install one, such as Solflare, and try again.'
  if (/network request failed|failed to fetch/i.test(raw))
    return 'Can’t reach the network. Check your connection and try again.'
  return fallback
}
