// Haptic feedback in one place, so every screen uses the same vocabulary:
// tap for a button, select for a choice, success/error/warning for outcomes, and
// commit for an irreversible action. Failures are silent (some devices have no motor).
import * as Haptics from 'expo-haptics'
import { Platform } from 'react-native'

const quiet = () => undefined
const android = Platform.OS === 'android'

export const haptic = {
  tap: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(quiet),
  select: () => void Haptics.selectionAsync().catch(quiet),
  success: () =>
    void (
      android
        ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm)
        : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    ).catch(quiet),
  error: () =>
    void (
      android
        ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Reject)
        : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
    ).catch(quiet),
  warning: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(quiet),
  commit: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(quiet),
  tick: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(quiet),
}
