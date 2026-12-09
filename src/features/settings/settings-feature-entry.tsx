import Constants from 'expo-constants'
import Ionicons from '@expo/vector-icons/Ionicons'
import { Link, type Href } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import type { ComponentProps } from 'react'
import { Linking, Pressable, Text, View } from 'react-native'

import { API_URL } from '@/features/api/data-access/api-client'
import { useSession, useSignOut } from '@/features/session/data-access/use-session'
import { SessionUiAccountCard } from '@/features/session/ui/session-ui-account-card'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ShellUiThemeSwitcher } from '@/features/shell/ui/shell-ui-theme-switcher'
import packageJson from '../../../package.json'

function LinkCard({
  description,
  href,
  icon,
  title,
}: {
  description: string
  href: Href
  icon: ComponentProps<typeof Ionicons>['name']
  title: string
}) {
  const { tintColor } = useTheme()
  return (
    <Link asChild href={href}>
      <Pressable accessibilityRole="button">
        <Card className="gap-2 p-5">
          <View className="flex-row items-center gap-2">
            <Ionicons color={tintColor} name={icon} size={22} />
            <Card.Title className="flex-1 text-xl font-bold">{title}</Card.Title>
            <Ionicons color={tintColor} name="chevron-forward" size={18} />
          </View>
          <Card.Description className="leading-relaxed">{description}</Card.Description>
        </Card>
      </Pressable>
    </Link>
  )
}

export function SettingsFeatureEntry() {
  const session = useSession()
  const signOut = useSignOut()
  const appName = Constants.expoConfig?.name ?? 'Exit Alarm'
  const appVersion = packageJson.version

  return (
    <ShellUiPage contentClassName="flex-1 justify-between gap-0">
      <View className="gap-6">
        {session ? (
          <SessionUiAccountCard
            address={session.address}
            right={
              <Button onPress={() => void signOut()} size="sm" variant="ghost">
                Sign out
              </Button>
            }
          />
        ) : null}
        <LinkCard
          description="Replay a real past rug through the live detector and get the alerts on this phone."
          href="/settings/demo"
          icon="flame-outline"
          title="Demo replay"
        />
        <LinkCard
          description="Network your wallet signs in on."
          href="/settings/cluster"
          icon="server-outline"
          title="Cluster"
        />
        <ShellUiThemeSwitcher />
      </View>
      <View className="items-center gap-1 py-3">
        <Pressable accessibilityRole="link" onPress={() => void Linking.openURL('https://www.coingecko.com/en/api')}>
          <Text className="text-xs text-neutral-500 underline dark:text-neutral-400">Data provided by CoinGecko</Text>
        </Pressable>
        <Text className="text-center text-muted">{`${appName} v${appVersion}`}</Text>
        {__DEV__ ? <Text className="text-xs text-muted">{API_URL}</Text> : null}
      </View>
    </ShellUiPage>
  )
}
