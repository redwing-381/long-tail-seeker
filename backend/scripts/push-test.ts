// S1 spike, push half: send one test notification to a device token.
// Usage: npm run push:test -- <fcm-device-token>
import { sendPush } from '../src/fcm.ts'

const token = process.argv[2]
if (!token) {
  console.error('Usage: npm run push:test -- <fcm-device-token>')
  process.exit(1)
}

const id = await sendPush({
  token,
  title: 'Exit Alarm test',
  body: 'If you can read this, FCM push works end to end.',
  data: { kind: 'test' },
})
console.log('Sent:', id)
