import { View } from 'react-native'

// Red for critical, amber for warning. Inline style: small fractional size classes
// don't apply reliably here.
// `offset` nudges it down to line up with the first line of a multi-line title.
export function SeverityDot({ critical, offset }: { critical: boolean; offset?: boolean }) {
  return (
    <View
      style={{
        backgroundColor: critical ? '#DC2626' : '#F59E0B',
        borderRadius: 5,
        height: 10,
        marginTop: 6,
        width: 10,
      }}
    />
  )
}
