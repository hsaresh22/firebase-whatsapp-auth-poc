import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'

// Local demo only. Never inherit a live project or external emulator address.
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099'
export const auth = getAuth(initializeApp({ projectId: 'demo-localsurfari' }))

export async function register({ email, password, phoneNumber }) {
  const { uid } = await auth.createUser({ email, password, phoneNumber, disabled: true })
  // A simulated claim for this emulator only. No real WhatsApp message was sent.
  await auth.setCustomUserClaims(uid, { whatsappVerified: true })
  await auth.updateUser(uid, { disabled: false })
  return uid
}
