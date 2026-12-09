import * as Linking from 'expo-linking'

// The SIWS `uri` field. The domain and nonce come from the backend's challenge.
export const APP_URI = Linking.createURL('/')
