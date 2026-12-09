import Ionicons from '@expo/vector-icons/Ionicons'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Alert } from 'heroui-native'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Spinner } from 'heroui-native/spinner'
import { cn } from 'heroui-native/utils'
import { useState } from 'react'
import { Linking, Pressable, ScrollView, Text, View } from 'react-native'

import { ApiError } from '@/features/api/data-access/api-client'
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
import { useToken } from '@/features/watch/data-access/use-watch'
import { formatError } from '@/features/wallet/util/format-error'

const PORTIONS = [25, 50, 100] as const
const HIGH_IMPACT_PCT = 5

function quoteErrorText(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === 'NO_ROUTE') return 'No exit route right now. There isn’t enough liquidity to sell this token.'
    if (error.code === 'INSUFFICIENT_FUNDS')
      return 'This wallet doesn’t hold enough of the token, or enough SOL for the fee.'
    if (error.code === 'UPSTREAM') return 'The swap service didn’t answer. Try again in a moment.'
  }
  return formatError(error)
}

function isCancel(error: unknown) {
  return /cancel|declin|reject|CancellationException/i.test(formatError(error))
}

function Choice({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      className="flex-1"
      onPress={onPress}
    >
      <View
        className={cn(
          'items-center rounded-xl border px-3 py-3',
          active ? 'border-blue-500 bg-blue-50 dark:bg-blue-950' : 'border-neutral-300 dark:border-neutral-700',
        )}
      >
        <Text
          className={cn(
            'font-medium',
            active ? 'text-blue-700 dark:text-blue-300' : 'text-neutral-800 dark:text-neutral-200',
          )}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  )
}

function Row({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <View className="flex-row justify-between gap-4 py-1">
      <Text className="text-sm text-neutral-600 dark:text-neutral-400">{label}</Text>
      <Text
        className={cn(
          'flex-shrink text-right text-sm font-medium',
          warn ? 'text-red-600 dark:text-red-400' : 'text-neutral-900 dark:text-white',
        )}
      >
        {value}
      </Text>
    </View>
  )
}

// F3: quote first, then the wallet shows the transaction and the user signs (rule 2).
// Nothing is ever signed or sent automatically.
export function ExitFeatureEntry({ mint }: { mint: string }) {
  const session = useSession()
  const wallet = useMobileWallet()
  const token = useToken(mint)
  const balance = useMainnetTokenBalance(session?.address, mint)
  const quote = useExitQuote()
  const swap = useExitSwap()
  const [out, setOut] = useState<OutSymbol>('USDC')
  const [portion, setPortion] = useState<(typeof PORTIONS)[number]>(100)

  const symbol = token.data?.symbol ?? 'token'
  const raw = balance.data ? BigInt(balance.data.raw) : 0n
  const amount = (raw * BigInt(portion)) / 100n
  const walletMismatch = !!wallet.account && !!session && wallet.account.address.toString() !== session.address
  const q = quote.data?.quote
  const impact = q?.priceImpact === null || q?.priceImpact === undefined ? null : Math.abs(q.priceImpact)
  const result = swap.data
  const succeeded = result?.status?.toLowerCase() === 'success'

  function resetQuote() {
    quote.reset()
    swap.reset()
  }

  function getQuote() {
    swap.reset()
    quote.mutate({ amount: amount.toString(), mint, outMint: OUT_MINTS[out] })
  }

  if (balance.isPending || token.isPending) {
    return (
      <View className="flex-1 items-center justify-center bg-white dark:bg-black">
        <Spinner />
      </View>
    )
  }

  return (
    <ScrollView className="flex-1 bg-white dark:bg-black" contentContainerClassName="gap-4 px-4 py-3">
      <Text className="text-2xl font-bold text-neutral-900 dark:text-white">Exit {symbol}</Text>
      <Text className="text-sm leading-5 text-neutral-600 dark:text-neutral-400">
        Sell through Jupiter on Solana mainnet. You’ll see the quote first, then approve the transaction in your wallet.
      </Text>

      {balance.error ? (
        <Text className="text-sm text-red-600 dark:text-red-400">
          Couldn’t read your balance: {formatError(balance.error)}
        </Text>
      ) : raw === 0n ? (
        <Alert status="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>You don’t hold {symbol} in this wallet</Alert.Title>
            <Alert.Description>There’s nothing to sell on mainnet from the signed-in wallet.</Alert.Description>
          </Alert.Content>
        </Alert>
      ) : (
        <Text className="text-base text-neutral-900 dark:text-white">
          You hold {fmtTokenAmount(balance.data.raw, balance.data.decimals)} {symbol}
        </Text>
      )}

      {walletMismatch ? (
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Different wallet account</Alert.Title>
            <Alert.Description>
              Your wallet is on another account than the one you signed in with. Sign out and sign in again.
            </Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}

      {raw === 0n ? null : (
        <View className="gap-2">
          <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300">Amount</Text>
          <View className="flex-row gap-2">
            {PORTIONS.map((p) => (
              <Choice
                active={portion === p}
                key={p}
                label={p === 100 ? 'All' : `${p}%`}
                onPress={() => (setPortion(p), resetQuote())}
              />
            ))}
          </View>
          <Text className="pt-2 text-sm font-medium text-neutral-700 dark:text-neutral-300">Receive</Text>
          <View className="flex-row gap-2">
            {(Object.keys(OUT_MINTS) as OutSymbol[]).map((o) => (
              <Choice active={out === o} key={o} label={o} onPress={() => (setOut(o), resetQuote())} />
            ))}
          </View>
        </View>
      )}

      {!q && raw > 0n ? (
        <Button isDisabled={amount === 0n || walletMismatch || quote.isPending} onPress={getQuote} size="lg">
          {quote.isPending ? 'Getting quote…' : 'Get quote'}
        </Button>
      ) : null}
      {quote.error ? (
        <Text className="text-sm text-red-600 dark:text-red-400">{quoteErrorText(quote.error)}</Text>
      ) : null}

      {q && balance.data ? (
        <Card className="gap-1 p-4">
          <Card.Title className="pb-1 text-base font-semibold">Quote</Card.Title>
          <Row
            label="You sell"
            value={`${fmtTokenAmount(q.inAmount, balance.data.decimals)} ${symbol} (${fmtUsd(q.inUsdValue)})`}
          />
          <Row
            label="You receive about"
            value={`${fmtTokenAmount(q.outAmount, OUT_DECIMALS[out])} ${out} (${fmtUsd(q.outUsdValue)})`}
          />
          <Row label="Price impact" value={fmtPct(impact, 2)} warn={(impact ?? 0) >= HIGH_IMPACT_PCT} />
          {q.slippageBps !== null ? <Row label="Max slippage" value={fmtPct(q.slippageBps / 100, 2)} /> : null}
          <Row label="Route" value={q.route.length ? q.route.join(' → ') : '—'} />
          <Text className="pt-2 text-xs text-neutral-500 dark:text-neutral-400">
            Quote by Jupiter{q.router ? ` (via ${q.router})` : ''}. It expires quickly; refresh it if your wallet says
            it’s too old.
          </Text>
        </Card>
      ) : null}

      {q && !succeeded ? (
        <View className="gap-2">
          {(impact ?? 0) >= HIGH_IMPACT_PCT ? (
            <Text className="text-sm text-red-600 dark:text-red-400">
              High price impact: you’d lose {fmtPct(impact, 1)} to slippage. Consider selling a smaller amount.
            </Text>
          ) : null}
          <Button
            isDisabled={swap.isPending}
            onPress={() => swap.mutate({ requestId: q.requestId, swapTx: quote.data!.swapTx })}
            size="lg"
            variant="danger"
          >
            {swap.isPending ? 'Waiting for your wallet…' : 'Sign and exit'}
          </Button>
          <Button isDisabled={swap.isPending || quote.isPending} onPress={getQuote} size="sm" variant="ghost">
            {quote.isPending ? 'Refreshing…' : 'Refresh quote'}
          </Button>
        </View>
      ) : null}

      {swap.error ? (
        <Text className="text-sm text-red-600 dark:text-red-400">
          {isCancel(swap.error) ? 'You cancelled in the wallet. Nothing was sent.' : quoteErrorText(swap.error)}
        </Text>
      ) : null}

      {result ? (
        <Card className="gap-2 p-4">
          <View className="flex-row items-center gap-2">
            <Ionicons
              color={succeeded ? '#16A34A' : '#DC2626'}
              name={succeeded ? 'checkmark-circle' : 'close-circle'}
              size={22}
            />
            <Card.Title className="text-base font-semibold">{succeeded ? 'Exit sent' : 'Swap failed'}</Card.Title>
          </View>
          {result.error ? <Text className="text-sm text-neutral-700 dark:text-neutral-300">{result.error}</Text> : null}
          {result.signature ? (
            <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(solscanTx(result.signature!))}>
              <Text className="text-sm font-medium text-blue-600 dark:text-blue-400">View transaction on Solscan</Text>
            </Pressable>
          ) : null}
          {!succeeded ? (
            <Button onPress={getQuote} size="sm" variant="outline">
              Get a new quote and retry
            </Button>
          ) : null}
        </Card>
      ) : null}
    </ScrollView>
  )
}
