import Ionicons from '@expo/vector-icons/Ionicons'
import { Button } from 'heroui-native/button'
import type { ComponentProps, ReactNode } from 'react'
import { Text, View } from 'react-native'

import { useTheme } from '@/features/shell/data-access/use-theme'

// Empty, error and loading states share one look.
export function ShellUiMessage({
  action,
  actionLabel,
  children,
  icon = 'information-circle-outline',
  title,
}: {
  action?: () => void
  actionLabel?: string
  children?: ReactNode
  icon?: ComponentProps<typeof Ionicons>['name']
  title: string
}) {
  const { mutedColor } = useTheme()
  return (
    <View className="items-center gap-3 px-6 py-10">
      <Ionicons color={mutedColor} name={icon} size={36} />
      <Text className="text-center text-lg font-semibold text-neutral-900 dark:text-white">{title}</Text>
      {typeof children === 'string' ? (
        <Text className="text-center text-base leading-6 text-neutral-600 dark:text-neutral-300">{children}</Text>
      ) : (
        children
      )}
      {action && actionLabel ? (
        <Button onPress={action} size="sm" variant="outline">
          {actionLabel}
        </Button>
      ) : null}
    </View>
  )
}
