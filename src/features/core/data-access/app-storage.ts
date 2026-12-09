import { createMMKV } from 'react-native-mmkv'

export const APP_STORAGE_ID = 'long-tail-seeker'

// One MMKV instance for the whole app (cluster choice, session).
export const appStorage = createMMKV({ id: APP_STORAGE_ID })
