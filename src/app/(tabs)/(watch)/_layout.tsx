import { Stack } from 'expo-router/stack'

import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiHeaderTitle } from '@/features/shell/ui/shell-ui-page-header'

export default function WatchLayout() {
  const { foregroundColor, navigationHeaderOptions } = useTheme()

  return (
    <Stack screenOptions={navigationHeaderOptions}>
      <Stack.Screen
        name="index"
        options={{
          headerTitle: () => (
            <ShellUiHeaderTitle
              foregroundColor={foregroundColor}
              icon="alarm-outline"
              tintColor="#DC2626"
              title="Exit Alarm"
            />
          ),
          title: 'Watch',
        }}
      />
    </Stack>
  )
}
