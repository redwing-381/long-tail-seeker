import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps, ReactNode } from 'react'
import { RefreshControl, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { haptic } from '@/features/ui/haptics'
import { Enter } from '@/features/ui/motion'
import { Button } from '@/features/ui/button'
import { Txt } from '@/features/ui/text'
import { usePalette } from '@/features/ui/tokens'

// A tab's page: a large title that sits in the content (no native header), then the body.
export function Screen({
  children,
  footer,
  onRefresh,
  refreshing = false,
  right,
  subtitle,
  title,
  topInset = true,
}: {
  children: ReactNode
  footer?: ReactNode
  onRefresh?: () => void
  refreshing?: boolean
  right?: ReactNode
  subtitle?: ReactNode
  title?: string
  topInset?: boolean
}) {
  const p = usePalette()
  const insets = useSafeAreaInsets()
  return (
    <View style={{ backgroundColor: p.bg, flex: 1 }}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          gap: 16,
          paddingBottom: footer ? 16 : 32,
          paddingHorizontal: 20,
          paddingTop: (topInset ? insets.top : 0) + 12,
        }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? (
            <RefreshControl
              colors={[p.brand]}
              onRefresh={() => {
                haptic.tick()
                onRefresh()
              }}
              progressBackgroundColor={p.surface}
              refreshing={refreshing}
              tintColor={p.brand}
            />
          ) : undefined
        }
      >
        {title ? (
          <Enter>
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12, paddingBottom: 4 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="display">{title}</Txt>
                {typeof subtitle === 'string' ? <Txt tone="muted">{subtitle}</Txt> : subtitle}
              </View>
              {right}
            </View>
          </Enter>
        ) : null}
        {children}
      </ScrollView>
      {topInset ? <StatusScrim /> : null}
      {footer ? (
        <View
          style={{
            backgroundColor: p.bg,
            borderTopColor: p.border,
            borderTopWidth: 1,
            paddingBottom: insets.bottom + 12,
            paddingHorizontal: 20,
            paddingTop: 12,
          }}
        >
          {footer}
        </View>
      ) : null}
    </View>
  )
}

// Content scrolls under the status bar; this keeps the clock readable over it.
export function StatusScrim() {
  const p = usePalette()
  const insets = useSafeAreaInsets()
  return (
    <View
      pointerEvents="none"
      style={{
        backgroundColor: p.bg,
        height: insets.top,
        left: 0,
        opacity: 0.94,
        position: 'absolute',
        right: 0,
        top: 0,
      }}
    />
  )
}

// Empty, error and signed-out states share one look.
export function EmptyState({
  action,
  actionLabel,
  children,
  icon = 'information-circle-outline',
  title,
  tone = 'neutral',
}: {
  action?: () => void
  actionLabel?: string
  children?: ReactNode
  icon?: ComponentProps<typeof Ionicons>['name']
  title: string
  tone?: 'neutral' | 'danger'
}) {
  const p = usePalette()
  return (
    <Enter index={1}>
      <View style={{ alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 36 }}>
        <View
          style={{
            alignItems: 'center',
            backgroundColor: tone === 'danger' ? p.brandSoft : p.surfaceAlt,
            borderRadius: 32,
            height: 64,
            justifyContent: 'center',
            width: 64,
          }}
        >
          <Ionicons color={tone === 'danger' ? p.brand : p.muted} name={icon} size={28} />
        </View>
        <Txt center variant="headline">
          {title}
        </Txt>
        {typeof children === 'string' ? (
          <Txt center tone="muted">
            {children}
          </Txt>
        ) : (
          children
        )}
        {action && actionLabel ? (
          <View style={{ paddingTop: 4 }}>
            <Button label={actionLabel} onPress={action} size="sm" variant="secondary" wide={false} />
          </View>
        ) : null}
      </View>
    </Enter>
  )
}
