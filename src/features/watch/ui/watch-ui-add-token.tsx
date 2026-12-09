import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Input } from 'heroui-native/input'
import { useState } from 'react'
import { Text } from 'react-native'

import { useAddToken } from '@/features/watch/data-access/use-watch'
import { formatError } from '@/features/wallet/util/format-error'

const ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

export function WatchUiAddToken({ onAdded }: { onAdded?: () => void }) {
  const [mint, setMint] = useState('')
  const add = useAddToken()
  const value = mint.trim()
  const valid = ADDRESS_RE.test(value)

  return (
    <Card className="gap-3 p-4">
      <Card.Title className="text-base font-semibold">Add a token by address</Card.Title>
      <Input
        autoCapitalize="none"
        autoCorrect={false}
        editable={!add.isPending}
        onChangeText={(t) => {
          setMint(t)
          add.reset()
        }}
        placeholder="Token mint address"
        value={mint}
      />
      {add.error ? <Text className="text-sm text-red-600 dark:text-red-400">{formatError(add.error)}</Text> : null}
      <Button
        isDisabled={!valid || add.isPending}
        onPress={() =>
          add.mutate(value, {
            onSuccess: () => {
              setMint('')
              onAdded?.()
            },
          })
        }
        size="sm"
        variant="secondary"
      >
        {add.isPending ? 'Checking token…' : 'Watch this token'}
      </Button>
    </Card>
  )
}
