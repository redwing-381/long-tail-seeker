import Constants from 'expo-constants'
import { useRouter } from 'expo-router'
import { Linking, View } from 'react-native'

import { API_URL } from '@/features/api/data-access/api-client'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { useSession, useSignOut } from '@/features/session/data-access/use-session'
import { SessionUiAccountCard } from '@/features/session/ui/session-ui-account-card'
import { setTheme, type Theme, useTheme } from '@/features/shell/data-access/use-theme'
import { Logo } from '@/features/ui/brand'
import { Button } from '@/features/ui/button'
import { haptic } from '@/features/ui/haptics'
import { ListRow } from '@/features/ui/list-row'
import { Enter } from '@/features/ui/motion'
import { Screen } from '@/features/ui/screen'
import { Segmented } from '@/features/ui/segmented'
import { Card, Divider, SectionTitle } from '@/features/ui/surface'
import { Txt } from '@/features/ui/text'
import packageJson from '../../../package.json'

export function SettingsFeatureEntry() {
  const router = useRouter()
  const session = useSession()
  const signOut = useSignOut()
  const { cluster } = useAppCluster()
  const { activeTheme } = useTheme()
  const appName = Constants.expoConfig?.name ?? 'Exit Alarm'

  return (
    <Screen title="Settings">
      {session ? (
        <Enter index={1}>
          <Card>
            <SessionUiAccountCard address={session.address} />
            <Button
              feedback="none"
              icon="log-out-outline"
              label="Sign out"
              onPress={() => {
                haptic.tap()
                void signOut()
              }}
              size="sm"
              variant="secondary"
            />
          </Card>
        </Enter>
      ) : null}

      <Enter index={2}>
        <SectionTitle>Try it</SectionTitle>
      </Enter>
      <Enter index={2}>
        <Card style={{ gap: 0, paddingVertical: 6 }}>
          <ListRow
            detail="Replay a real past rug and get the alerts on this phone"
            icon="flame"
            iconTone="brand"
            onPress={() => router.push('/settings/demo')}
            title="Demo replay"
          />
        </Card>
      </Enter>

      <Enter index={3}>
        <SectionTitle>App</SectionTitle>
      </Enter>
      <Enter index={3}>
        <Card style={{ gap: 0, paddingVertical: 6 }}>
          <ListRow
            detail={`Your wallet signs on ${cluster.label}`}
            icon="globe-outline"
            iconTone="info"
            onPress={() => router.push('/settings/cluster')}
            title="Network"
          />
          <Divider />
          <View style={{ gap: 12, paddingVertical: 14 }}>
            <Txt variant="bodyStrong">Appearance</Txt>
            <Segmented<Theme>
              accessibilityLabel="Appearance"
              onChange={setTheme}
              options={[
                { label: 'System', value: 'system' },
                { label: 'Dark', value: 'dark' },
                { label: 'Light', value: 'light' },
              ]}
              value={activeTheme}
            />
          </View>
        </Card>
      </Enter>

      <Enter index={4}>
        <SectionTitle>About</SectionTitle>
      </Enter>
      <Enter index={4}>
        <Card style={{ gap: 0, paddingVertical: 6 }}>
          <ListRow
            accessibilityRole="link"
            detail="Prices, token info, holders, trades and liquidity events"
            icon="analytics-outline"
            onPress={() => void Linking.openURL('https://www.coingecko.com/en/api')}
            title="Data provided by CoinGecko"
          />
          <Divider />
          <ListRow
            accessibilityRole="link"
            detail="Exit swaps are quoted and routed by Jupiter"
            icon="swap-horizontal-outline"
            onPress={() => void Linking.openURL('https://jup.ag')}
            title="Swaps by Jupiter"
          />
        </Card>
      </Enter>

      <View style={{ alignItems: 'center', gap: 6, paddingTop: 8 }}>
        <Logo size={28} />
        <Txt tone="faint" variant="caption">
          {`${appName} v${packageJson.version}`}
        </Txt>
        <Txt center tone="faint" variant="caption">
          Risk levels and alerts are Exit Alarm’s own analysis, not financial advice.
        </Txt>
        {__DEV__ ? (
          <Txt tone="faint" variant="caption">
            {API_URL}
          </Txt>
        ) : null}
      </View>
    </Screen>
  )
}
