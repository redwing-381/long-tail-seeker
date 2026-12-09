import Ionicons from '@expo/vector-icons/Ionicons'
import type { SolanaClusterId } from '@wallet-ui/react-native-kit'
import { useState } from 'react'
import { TextInput, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { Button } from '@/features/ui/button'
import { haptic } from '@/features/ui/haptics'
import { Enter } from '@/features/ui/motion'
import { PressableScale } from '@/features/ui/pressable-scale'
import { Screen } from '@/features/ui/screen'
import { Card, Divider, Notice, Pill, SectionTitle } from '@/features/ui/surface'
import { Txt } from '@/features/ui/text'
import { radius, usePalette } from '@/features/ui/tokens'

// The network the wallet signs for. Selling is a mainnet transaction, so mainnet is the default.
export function SettingsFeatureCluster() {
  const p = usePalette()
  const { cluster, clusters, resetClusters, setCluster, updateClusterUrl } = useAppCluster()
  const [editingId, setEditingId] = useState<SolanaClusterId>(cluster.id)
  const editing = clusters.find((c) => c.id === editingId) ?? clusters[0]
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [status, setStatus] = useState<string | null>(null)
  const url = editing ? (draft[editing.id] ?? editing.url) : ''

  return (
    <Screen topInset={false}>
      {cluster.id !== 'solana:mainnet' ? (
        <Notice title="Selling needs Mainnet">
          Exit swaps are real mainnet transactions. Switch back to Mainnet before you sell.
        </Notice>
      ) : null}

      <Enter>
        <Card style={{ gap: 0, paddingVertical: 4 }}>
          {clusters.map((c, i) => {
            const active = c.id === cluster.id
            return (
              <View key={c.id}>
                {i ? <Divider /> : null}
                <PressableScale
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active, disabled: !c.isEnabled }}
                  feedback="none"
                  onPress={() => {
                    setEditingId(c.id)
                    setStatus(null)
                    if (c.isEnabled && !active) {
                      haptic.select()
                      setCluster(c.id)
                    }
                  }}
                  scaleTo={0.985}
                  style={{ alignItems: 'center', flexDirection: 'row', gap: 14, minHeight: 60, paddingVertical: 10 }}
                >
                  <View
                    style={{
                      alignItems: 'center',
                      borderColor: active ? p.ink : p.border,
                      borderRadius: 12,
                      borderWidth: 2,
                      height: 24,
                      justifyContent: 'center',
                      width: 24,
                    }}
                  >
                    {active ? (
                      <View style={{ backgroundColor: p.ink, borderRadius: 6, height: 12, width: 12 }} />
                    ) : null}
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Txt variant="bodyStrong">{c.label}</Txt>
                    <Txt numberOfLines={1} tone="faint" variant="caption">
                      {c.url || 'No RPC URL set'}
                    </Txt>
                  </View>
                  {c.id === 'solana:mainnet' ? <Pill label="For selling" tone="safe" /> : null}
                  {!c.isEnabled ? <Pill label="Off" tone="warn" /> : null}
                </PressableScale>
              </View>
            )
          })}
        </Card>
      </Enter>

      {editing ? (
        <Enter index={1}>
          <SectionTitle>{`${editing.label} RPC`}</SectionTitle>
        </Enter>
      ) : null}
      {editing ? (
        <Enter index={1}>
          <Card>
            <Txt tone="muted" variant="caption">
              Use your own RPC for this network. Leave it empty to turn the network off.
            </Txt>
            <View
              style={{
                alignItems: 'center',
                backgroundColor: p.surfaceAlt,
                borderRadius: radius.md,
                flexDirection: 'row',
                gap: 8,
                paddingHorizontal: 14,
              }}
            >
              <Ionicons color={p.faint} name="link-outline" size={18} />
              <TextInput
                accessibilityLabel={`${editing.label} RPC URL`}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                onChangeText={(v) => setDraft((d) => ({ ...d, [editing.id]: v }))}
                placeholder="https://"
                placeholderTextColor={p.faint}
                style={{ color: p.ink, flex: 1, fontSize: 15, minHeight: 48 }}
                value={url}
              />
            </View>
            {status ? (
              <Txt tone="muted" variant="caption">
                {status}
              </Txt>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Button
                  label="Save"
                  onPress={() => {
                    try {
                      updateClusterUrl(editing.id, url)
                      setDraft((d) => {
                        const next = { ...d }
                        delete next[editing.id]
                        return next
                      })
                      haptic.success()
                      setStatus(`${editing.label} RPC saved.`)
                    } catch (error) {
                      haptic.error()
                      setStatus(error instanceof Error ? error.message : 'Couldn’t save that URL.')
                    }
                  }}
                  size="md"
                  variant="secondary"
                />
              </View>
              <Button
                label="Reset all"
                onPress={() => {
                  resetClusters()
                  setDraft({})
                  setStatus('Networks reset to the defaults.')
                }}
                size="md"
                variant="ghost"
                wide={false}
              />
            </View>
          </Card>
        </Enter>
      ) : null}
    </Screen>
  )
}
