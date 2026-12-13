// What a wallet needs to recognise Exit Alarm: an https identity it can show with our
// icon, and a Digital Asset Links file tying that domain to the Android app.
// Since 1.0.4 the app's MWA identity is https://redwing-381.github.io, which serves the same
// files; this server serves them too, for 1.0.3 and as a fallback.
import { readFileSync } from 'node:fs'

export const ANDROID_PACKAGE = 'com.redwing381.exitalarm'

// SHA-256 of Exit Alarm's own release key (since 1.0.5; CN=Exit Alarm, O=redwing-381). Never
// list the public React Native debug key (FA:C6:17:45:…): anyone can sign an app with it,
// so it would let any app pose as Exit Alarm. ANDROID_CERT_SHA256 overrides this.
export const RELEASE_CERT_SHA256 =
  '27:4C:5F:55:19:2D:E0:15:D6:12:68:66:DB:79:0B:7B:E1:92:EC:FF:22:38:B2:73:32:FD:E6:91:9E:DA:54:59'

export function assetLinks() {
  const fingerprints = (process.env.ANDROID_CERT_SHA256 ?? RELEASE_CERT_SHA256)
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
