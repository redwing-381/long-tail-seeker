import Ionicons from '@expo/vector-icons/Ionicons'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { AppState, Linking, View } from 'react-native'
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated'

import { ApiError } from '@/features/api/data-access/api-client'
import type { ExitQuote } from '@/features/api/data-access/api-types'
import {
  OUT_DECIMALS,
  OUT_MINTS,
  type OutSymbol,
  useExitQuote,
  useExitSwap,
  useMainnetTokenBalance,
} from '@/features/exit/data-access/use-exit'
import { useSession } from '@/features/session/data-access/use-session'
import { fmtPct, fmtTokenAmount, fmtUsd, solscanTx } from '@/features/shell/util/format'
import { CheckDraw } from '@/features/ui/brand'
import { Button } from '@/features/ui/button'
import { haptic } from '@/features/ui/haptics'
import { Enter, Skeleton } from '@/features/ui/motion'
import { PressableScale } from '@/features/ui/pressable-scale'
import { Screen } from '@/features/ui/screen'
import { Segmented } from '@/features/ui/segmented'
import { SlideToConfirm } from '@/features/ui/slide-to-confirm'
import { Card, Divider, Notice } from '@/features/ui/surface'
import { Txt } from '@/features/ui/text'
import { usePalette } from '@/features/ui/tokens'
import { useToken } from '@/features/watch/data-access/use-watch'
import { WatchUiTokenAvatar } from '@/features/watch/ui/watch-ui-token-avatar'
import { formatError, friendlyError } from '@/features/wallet/util/format-error'

const PORTIONS = [25, 50, 100] as const
const HIGH_IMPACT_PCT = 5
// Jupiter's transaction is valid for about a minute (its blockhash expires), and the
// wallet takes a few seconds to open. So the quote on screen is refreshed every 20 s,
// and one older than 25 s is never sent: it's refreshed and the user slides again.
const REFRESH_MS = 20_000
const MAX_SEND_AGE_MS = 25_000

type Offer = { quote: ExitQuote; swapTx: string; at: number }

// Jupiter's /execute error when the transaction's blockhash ran out (code -1005).
function resultErrorText(error: string | null) {
  if (!error) return 'Get a new quote and try again.'
  if (/expired/i.test(error))
    return 'The quote ran out before the sale reached the network. Get a new quote and approve it within about 30 seconds.'
  return error
}

function quoteErrorText(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === 'NO_ROUTE') return 'No exit route right now. There isn’t enough liquidity to sell this token.'
    if (error.code === 'INSUFFICIENT_FUNDS')
      return 'This wallet doesn’t hold enough of the token, or enough SOL for the fee.'
    if (error.code === 'UPSTREAM') return 'Jupiter didn’t answer. Try again in a moment.'
  }
  return friendlyError(error)
}

function isCancel(error: unknown) {
  return /cancel|declin|reject|CancellationException/i.test(formatError(error))
}

function Row({ hint, label, value, tone }: { hint?: string; label: string; value: string; tone?: 'brand' | 'warn' }) {
  return (
    <View style={{ flexDirection: 'row', gap: 16, justifyContent: 'space-between' }}>
      <View style={{ flexShrink: 1, gap: 1 }}>
        <Txt tone="muted">{label}</Txt>
        {hint ? (
          <Txt tone="faint" variant="caption">
            {hint}
          </Txt>
        ) : null}
      </View>
      <Txt numeric style={{ flexShrink: 1, textAlign: 'right' }} tone={tone ?? 'ink'} variant="bodyStrong">
        {value}
      </Txt>
    </View>
  )
}

// F3: quote first, then the wallet shows the transaction and the user signs (rule 2).
// Nothing is ever signed or sent automatically; sending takes a deliberate slide.
export function ExitFeatureEntry({ mint }: { mint: string }) {
  const p = usePalette()
  const router = useRouter()
  const session = useSession()
  const wallet = useMobileWallet()
  const token = useToken(mint)
  const balance = useMainnetTokenBalance(session?.address, mint)
  const quote = useExitQuote()
  const swap = useExitSwap()
  const [out, setOut] = useState<OutSymbol>('USDC')
  const [portion, setPortion] = useState<(typeof PORTIONS)[number]>(100)
  // The quote on screen. Kept apart from the mutation so a background refresh doesn't
  // blank the card while the new price loads.
  const [offer, setOffer] = useState<Offer | null>(null)
  const [silentFetch, setSilentFetch] = useState(false)
  const [priceUpdated, setPriceUpdated] = useState(false)

  const symbol = token.data?.symbol ?? 'token'
  const raw = balance.data ? BigInt(balance.data.raw) : 0n
  const decimals = balance.data?.decimals ?? 0
  const amount = (raw * BigInt(portion)) / 100n
  const walletMismatch = !!wallet.account && !!session && wallet.account.address.toString() !== session.address
  const q = offer?.quote
  const impact = q?.priceImpact === null || q?.priceImpact === undefined ? null : Math.abs(q.priceImpact)
  const highImpact = (impact ?? 0) >= HIGH_IMPACT_PCT
  const result = swap.data
  const succeeded = result?.status?.toLowerCase() === 'success'

  function resetQuote() {
    setOffer(null)
    setPriceUpdated(false)
    quote.reset()
    swap.reset()
  }

  function fetchQuote(silent: boolean) {
    setSilentFetch(silent)
    quote.mutate(
      { amount: amount.toString(), decimals, mint, outMint: OUT_MINTS[out] },
      {
        onError: () => (silent ? undefined : haptic.error()),
        onSuccess: (d) => {
          setOffer({ ...d, at: Date.now() })
          if (!silent) haptic.tick()
        },
      },
    )
  }

  function getQuote() {
    swap.reset()
    setPriceUpdated(false)
    fetchQuote(false)
  }

  // Keep the quote fresh while it's on screen: never while the wallet is open or after a
  // sale was sent. Also refresh on returning to the app if the quote went stale meanwhile.
  const canRefresh = !!offer && !swap.isPending && !result && !quote.isPending
  const fetchRef = useRef(fetchQuote)
  useEffect(() => {
    fetchRef.current = fetchQuote
  })
  useEffect(() => {
    if (!canRefresh || !offer) return
    const timer = setTimeout(
      () => {
        if (AppState.currentState === 'active') fetchRef.current(true)
      },
      Math.max(0, REFRESH_MS - (Date.now() - offer.at)),
    )
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && Date.now() - offer.at > REFRESH_MS) fetchRef.current(true)
    })
    return () => {
      clearTimeout(timer)
      sub.remove()
    }
  }, [canRefresh, offer])

  function send() {
    if (!offer) return
    // Too old to land: fetch a new price and let the user check it before sliding again.
    if (Date.now() - offer.at > MAX_SEND_AGE_MS) {
      swap.reset()
      setPriceUpdated(true)
      fetchQuote(false)
      return
    }
    setPriceUpdated(false)
    swap.mutate(
      { requestId: offer.quote.requestId, swapTx: offer.swapTx },
      {
        onError: (e) => (isCancel(e) ? haptic.warning() : haptic.error()),
        onSuccess: (r) => (r.status?.toLowerCase() === 'success' ? haptic.success() : haptic.error()),
      },
    )
  }

  if (balance.isPending || token.isPending) {
    return (
      <Screen topInset={false}>
        <Skeleton height={64} style={{ borderRadius: 20 }} />
        <Skeleton height={120} style={{ borderRadius: 20 }} />
        <Skeleton height={56} style={{ borderRadius: 28 }} />
      </Screen>
    )
  }

  // Done: the swap landed.
  if (result && succeeded) {
    return (
      <Screen topInset={false}>
        <View style={{ alignItems: 'center', flex: 1, gap: 14, justifyContent: 'center', paddingVertical: 40 }}>
          <CheckDraw color={p.safe} size={96} />
          <Animated.View entering={FadeInDown.delay(500)} style={{ alignItems: 'center', gap: 6 }}>
            <Txt center variant="title">
              You’re out
            </Txt>
            <Txt center tone="muted">
              Sold {q ? fmtTokenAmount(q.inAmount, decimals) : ''} {symbol} for about{' '}
              {q ? `${fmtTokenAmount(q.outAmount, OUT_DECIMALS[out])} ${out}` : out}.
            </Txt>
          </Animated.View>
          {result.signature ? (
            <Animated.View entering={FadeIn.delay(700)}>
              <PressableScale
                accessibilityLabel="View transaction on Solscan"
                accessibilityRole="link"
                onPress={() => void Linking.openURL(solscanTx(result.signature!))}
                style={{ alignItems: 'center', flexDirection: 'row', gap: 6, padding: 8 }}
              >
                <Txt tone="info" variant="label">
                  View transaction on Solscan
                </Txt>
                <Ionicons color={p.info} name="open-outline" size={15} />
              </PressableScale>
            </Animated.View>
          ) : null}
        </View>
        <Button label="Done" onPress={() => router.back()} size="lg" />
      </Screen>
    )
  }

  return (
    <Screen topInset={false}>
      <Enter>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 14 }}>
          <WatchUiTokenAvatar imageUrl={token.data?.imageUrl ?? null} size={52} symbol={symbol} />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="title">Exit {symbol}</Txt>
            <Txt tone="muted" variant="caption">
              Sell through Jupiter on Solana mainnet
            </Txt>
          </View>
        </View>
      </Enter>

      {balance.error ? (
        <Notice title="Couldn’t read your balance" tone="danger">
          {friendlyError(balance.error, 'Check your connection and try again.')}
        </Notice>
      ) : raw === 0n ? (
        <Enter index={1}>
          <Notice icon="wallet-outline" title={`You don’t hold ${symbol} in this wallet`} tone="info">
            There’s nothing to sell on mainnet from the signed-in wallet.
          </Notice>
        </Enter>
      ) : (
        <Enter index={1}>
          <Card>
            <Txt tone="muted" variant="overline">
              Amount to sell
            </Txt>
            <View style={{ gap: 2 }}>
              <Txt numeric variant="figure">
                {fmtTokenAmount(amount.toString(), decimals)} {symbol}
              </Txt>
              <Txt tone="muted" variant="caption">
                of {fmtTokenAmount(raw.toString(), decimals)} {symbol} in your wallet
              </Txt>
            </View>
            <Segmented
              accessibilityLabel="Amount to sell"
              onChange={(v) => {
                setPortion(v)
                resetQuote()
              }}
              options={PORTIONS.map((x) => ({ label: x === 100 ? 'All' : `${x}%`, value: x }))}
              value={portion}
            />
            <Divider />
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12 }}>
              <Txt style={{ flex: 1 }} tone="muted" variant="overline">
                Receive as
              </Txt>
              <View style={{ width: 170 }}>
                <Segmented
                  accessibilityLabel="Token to receive"
                  onChange={(v) => {
                    setOut(v)
                    resetQuote()
                  }}
                  options={(Object.keys(OUT_MINTS) as OutSymbol[]).map((o) => ({ label: o, value: o }))}
                  value={out}
                />
              </View>
            </View>
          </Card>
        </Enter>
      )}

      {walletMismatch ? (
        <Notice title="Your wallet switched accounts" tone="danger">
          Switch back to the account you signed in with, or sign out and sign in with this one.
        </Notice>
      ) : null}

      {!q && raw > 0n ? (
        <Enter index={2}>
          <Button
            disabled={amount === 0n || walletMismatch}
            icon="pricetag-outline"
            label={quote.isPending ? 'Getting the best price…' : 'Get quote'}
            loading={quote.isPending}
            onPress={getQuote}
            size="lg"
          />
        </Enter>
      ) : null}
      {quote.error && !(silentFetch && offer) ? (
        <Notice title="Can’t get a price right now" tone="danger">
          {quoteErrorText(quote.error)}
        </Notice>
      ) : null}

      {q && balance.data ? (
        <Animated.View
          entering={FadeInDown.springify().damping(18)}
          exiting={FadeOut.duration(120)}
          key={`${portion}-${out}`}
        >
          <Card>
            <Txt tone="muted" variant="overline">
              You receive about
            </Txt>
            <View style={{ gap: 2 }}>
              <Txt numeric style={{ fontSize: 34, lineHeight: 40 }} variant="figure">
                {fmtTokenAmount(q.outAmount, OUT_DECIMALS[out])} {out}
              </Txt>
              <Txt numeric tone="muted">
                {fmtUsd(q.outUsdValue)}
              </Txt>
            </View>
            <Divider />
            <Row label="You sell" value={`${fmtTokenAmount(q.inAmount, balance.data.decimals)} ${symbol}`} />
            <Row label="Value" value={fmtUsd(q.inUsdValue)} />
            <Row
              hint="How much your sale moves the price"
              label="Price impact"
              tone={highImpact ? 'brand' : undefined}
              value={fmtPct(impact, 2)}
            />
            {q.slippageBps !== null ? (
              <Row
                hint="If the price moves more, the sale cancels"
                label="Max slippage"
                value={fmtPct(q.slippageBps / 100, 2)}
              />
            ) : null}
            <Row
              hint="The pools your sale goes through"
              label="Route"
              value={q.route.length ? q.route.join(' → ') : '—'}
            />
            <Txt tone="faint" variant="caption">
              Quote by Jupiter{q.router ? ` via ${q.router}` : ''}. It updates every 20 seconds until you slide.
            </Txt>
          </Card>
        </Animated.View>
      ) : null}

      {q && !succeeded ? (
        <View style={{ gap: 12 }}>
          {highImpact ? (
            <Notice title={`High price impact: ${fmtPct(impact, 1)}`} tone="danger">
              Selling this much moves the price a lot. Consider a smaller amount.
            </Notice>
          ) : null}
          {priceUpdated && !quote.isPending ? (
            <Notice icon="refresh" title="Price updated" tone="info">
              The last quote was too old to send. Check the new price, then slide again.
            </Notice>
          ) : null}
          {swap.error ? (
            isCancel(swap.error) ? (
              <Notice title="Not signed in your wallet" tone="info">
                Nothing was sent. Slide again when you’re ready.
              </Notice>
            ) : (
              <Notice title="Couldn’t send the sale" tone="danger">
                {quoteErrorText(swap.error)}
              </Notice>
            )
          ) : null}
          {result && !succeeded ? (
            <Notice title="The sale didn’t go through" tone="danger">
              {resultErrorText(result.error)}
            </Notice>
          ) : null}
          <SlideToConfirm
            busy={swap.isPending}
            busyLabel="Approve in your wallet…"
            disabled={walletMismatch || !!result || quote.isPending}
            label={`Slide to sell ${symbol}`}
            onConfirm={send}
          />
          <Button
            disabled={swap.isPending}
            icon="refresh"
            label={quote.isPending ? 'Refreshing…' : result ? 'Get a new quote' : 'Refresh quote'}
            loading={quote.isPending}
            onPress={getQuote}
            size="sm"
            variant="ghost"
          />
          <Txt center tone="faint" variant="caption">
            Your wallet shows the transaction before anything is sent.
          </Txt>
        </View>
      ) : null}
    </Screen>
  )
}
