import { useState } from 'react'
import { View } from 'react-native'

import type { TokenPick } from '@/features/api/data-access/api-types'
import { ShellUiAttribution } from '@/features/shell/ui/shell-ui-attribution'
import { fmtUsd } from '@/features/shell/util/format'
import { haptic } from '@/features/ui/haptics'
import { Skeleton } from '@/features/ui/motion'
import { PressableScale } from '@/features/ui/pressable-scale'
import { Txt } from '@/features/ui/text'
import { radius, usePalette } from '@/features/ui/tokens'
import { useAddToken, usePopularTokens, useTokenSearch } from '@/features/watch/data-access/use-watch'
import { WatchUiTokenPickRow } from '@/features/watch/ui/watch-ui-token-pick-row'
import { friendlyError } from '@/features/wallet/util/format-error'

const FIRST = 6
const COINGECKO_URL = 'https://www.coingecko.com/en/categories/solana-meme-coins'

// Watches a token and reports which one is in flight, for the row spinners.
function useWatchPick(onAdded?: () => void) {
  const add = useAddToken()
  const [adding, setAdding] = useState<string | null>(null)
  function watch(mint: string) {
    setAdding(mint)
    add.mutate(mint, {
      onError: () => haptic.error(),
      onSettled: () => setAdding(null),
      onSuccess: () => {
        haptic.success()
        onAdded?.()
      },
    })
  }
  return { adding, error: add.error, watch }
}

function Loading() {
  return (
    <View style={{ gap: 8, paddingTop: 4 }}>
      {[0, 1, 2].map((i) => (
        <Skeleton height={44} key={i} style={{ borderRadius: radius.md }} />
      ))}
    </View>
  )
}

function PickList({
  adding,
  caption,
  limit,
  onWatch,
  tokens,
}: {
  adding: string | null
  caption: (t: TokenPick) => { text: string; tone?: 'muted' | 'warn' }
  limit?: number
  onWatch: (mint: string) => void
  tokens: TokenPick[]
}) {
  const p = usePalette()
  const [showAll, setShowAll] = useState(false)
  const shown = limit && !showAll ? tokens.slice(0, limit) : tokens
  return (
    <View>
      {shown.map((t) => {
        const c = caption(t)
        return (
          <WatchUiTokenPickRow
            adding={adding === t.mint}
            caption={c.text}
            captionTone={c.tone}
            key={t.mint}
            onAdd={() => onWatch(t.mint)}
            token={t}
          />
        )
      })}
      {limit && tokens.length > limit ? (
        <PressableScale
          accessibilityRole="button"
          feedback="tap"
          onPress={() => setShowAll((v) => !v)}
          scaleTo={0.97}
          style={{ alignItems: 'center', justifyContent: 'center', minHeight: 44 }}
        >
          <Txt style={{ color: p.ink }} variant="label">
            {showAll ? 'Show fewer' : `Show all ${tokens.length}`}
          </Txt>
        </PressableScale>
      ) : null}
    </View>
  )
}

// The biggest Solana meme coins by market cap, so the usual ones are a tap away.
export function WatchUiPopularTokens({ onAdded }: { onAdded?: () => void }) {
  const popular = usePopularTokens()
  const { adding, error, watch } = useWatchPick(onAdded)
  const tokens = popular.data?.tokens ?? []
  return (
    <View style={{ gap: 4 }}>
      <Txt tone="muted" variant="overline">
        Popular on Solana
      </Txt>
      {popular.isPending ? (
        <Loading />
      ) : popular.error ? (
        <Txt tone="brand" variant="caption">
          {friendlyError(popular.error, 'Couldn’t load popular tokens. Search or paste an address instead.')}
        </Txt>
      ) : (
        <PickList
          adding={adding}
          caption={(t) => ({ text: `${fmtUsd(t.priceUsd)} · ${fmtUsd(t.marketCapUsd)} market cap` })}
          limit={FIRST}
          onWatch={watch}
          tokens={tokens}
        />
      )}
      {error ? (
        <Txt tone="brand" variant="caption">
          {friendlyError(error)}
        </Txt>
      ) : null}
      <ShellUiAttribution href={COINGECKO_URL} label="Data provided by CoinGecko" />
    </View>
  )
}

// Tokens whose name or symbol matches. Unlisted ones say so: copycats of popular tokens
// usually aren't on CoinGecko.
export function WatchUiTokenSearchResults({ onAdded, query }: { onAdded?: () => void; query: string }) {
  const search = useTokenSearch(query)
  const { adding, error, watch } = useWatchPick(onAdded)
  const tokens = search.data?.tokens ?? []
  return (
    <View style={{ gap: 4 }}>
      <Txt tone="muted" variant="overline">
        Results
      </Txt>
      {search.isPending ? (
        <Loading />
      ) : search.error ? (
        <Txt tone="brand" variant="caption">
          {friendlyError(search.error, 'Search didn’t work. Try again, or paste the token’s address.')}
        </Txt>
      ) : tokens.length === 0 ? (
        <Txt tone="muted" variant="caption">
          {`No Solana token matches “${query.trim()}”. Check the spelling, or paste its address.`}
        </Txt>
      ) : (
        <PickList
          adding={adding}
          caption={(t) =>
            t.listed
              ? { text: `${fmtUsd(t.priceUsd)} · Listed on CoinGecko` }
              : { text: `${fmtUsd(t.priceUsd)} · Not on CoinGecko, may be a copy`, tone: 'warn' }
          }
          onWatch={watch}
          tokens={tokens}
        />
      )}
      {error ? (
        <Txt tone="brand" variant="caption">
          {friendlyError(error)}
        </Txt>
      ) : null}
      <ShellUiAttribution label="On-chain data provided by GeckoTerminal" />
    </View>
  )
}
