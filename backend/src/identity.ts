// What a wallet needs to recognise Exit Alarm: an https identity it can show with our
// icon, and a Digital Asset Links file tying that domain to the Android app.
// The MWA identity is { name: 'Exit Alarm', uri: <this server>, icon: '/icon.png' }, and the
// SIWS domain is this server's host, so the wallet sees one consistent origin.
import { readFileSync } from 'node:fs'

export const ANDROID_PACKAGE = 'com.redwing381.exitalarm'

// SHA-256 of the certificate the APK is signed with. The hackathon build uses the Android
// debug key; set ANDROID_CERT_SHA256 when a release key replaces it.
const DEBUG_CERT_SHA256 =
  'FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C'

export function assetLinks() {
  const fingerprints = (process.env.ANDROID_CERT_SHA256 ?? DEBUG_CERT_SHA256)
    .split(',')
    .map((f) => f.trim().toUpperCase())
    .filter(Boolean)
  return [
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: { namespace: 'android_app', package_name: ANDROID_PACKAGE, sha256_cert_fingerprints: fingerprints },
    },
  ]
}

export const APP_ICON_PNG = readFileSync(new URL('../public/icon.png', import.meta.url))

// The home page: what this server is, and that it never asks for a wallet. Wallets and scam
// scanners look at the identity domain; an empty API host asking for signatures reads as a drainer.
export const HOME_PAGE_HTML = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8')
