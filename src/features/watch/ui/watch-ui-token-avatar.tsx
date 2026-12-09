import { useState } from 'react'
import { Image, Text, View } from 'react-native'

// Token image, falling back to the symbol's initial when there's no image or it fails to load.
export function WatchUiTokenAvatar({
  imageUrl,
  size = 40,
  symbol,
}: {
  imageUrl: string | null
  size?: number
  symbol: string
}) {
  const [failed, setFailed] = useState(false)
  if (imageUrl && !failed) {
    return (
      <Image
        onError={() => setFailed(true)}
        source={{ uri: imageUrl }}
        style={{ borderRadius: size / 2, height: size, width: size }}
      />
    )
  }
  return (
    <View
      className="items-center justify-center bg-neutral-200 dark:bg-neutral-800"
      style={{ borderRadius: size / 2, height: size, width: size }}
    >
      <Text className="font-semibold text-neutral-700 dark:text-neutral-200">{symbol.slice(0, 1).toUpperCase()}</Text>
    </View>
  )
}
