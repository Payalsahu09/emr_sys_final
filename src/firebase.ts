import { initializeApp, getApps } from "firebase/app"
import { getMessaging, getToken, isSupported, onMessage } from "firebase/messaging"

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

function hasFirebaseConfig() {
  return Object.values(firebaseConfig).every(Boolean)
}

async function getFirebaseMessaging() {
  if (!hasFirebaseConfig()) {
    return null
  }

  if (!(await isSupported())) {
    return null
  }

  const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig)
  return getMessaging(app)
}

export async function messaging() {
  return getFirebaseMessaging()
}

export async function fetchToken() {
  const messagingInstance = await getFirebaseMessaging()
  if (!messagingInstance) {
    return null
  }

  const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY
  if (!vapidKey) {
    return null
  }

  if (typeof window === "undefined" || !("Notification" in window)) {
    return null
  }

  const registration = await navigator.serviceWorker.getRegistration()
  return getToken(messagingInstance, {
    vapidKey,
    serviceWorkerRegistration: registration ?? undefined,
  })
}

export async function handleTokenRefresh() {
  return undefined
}

export { onMessage }
