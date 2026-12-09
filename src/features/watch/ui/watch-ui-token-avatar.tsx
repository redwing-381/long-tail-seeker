import { useState } from 'react'
import { Image, View } from 'react-native'

import { Txt } from '@/features/ui/text'
import { font, usePalette } from '@/features/ui/tokens'

// A stable colour per token, so a token without an image still looks like itself.
const HUES = ['#3B82F6', '#14B8A6', '#F59E0B', '#EC4899', '#10B981', '#F97316', '#06B6D4', '#84CC16']
function hueFor(symbol: string) {
  let h = 0
  for (const c of symbol) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return HUES[h % HUES.length]
}

// Token image, falling back to the symbol's initial when there's no image or it fails to load.
export function WatchUiTokenAvatar({
  imageUrl,
  size = 44,
  symbol,
}: {
  imageUrl: string | null
  size?: number
  symbol: string
}) {
  const p = usePalette()
  const [failed, setFailed] = useState(false)
  if (imageUrl && !failed) {
    return (
      <Image
        accessibilityIgnoresInvertColors
        onError={() => setFailed(true)}
        source={{ uri: imageUrl }}
        style={{ backgroundColor: p.surfaceAlt, borderRadius: size / 2, height: size, width: size }}
      />
    )
  }
  const hue = hueFor(symbol)
  return (
    <View
      style={{
        alignItems: 'center',
        backgroundColor: `${hue}26`,
        borderRadius: size / 2,
        height: size,
        justifyContent: 'center',
        width: size,
      }}
    >
      <Txt style={{ color: hue, fontFamily: font.heavy, fontSize: size * 0.4 }}>{symbol.slice(0, 1).toUpperCase()}</Txt>
    </View>
  )
}
