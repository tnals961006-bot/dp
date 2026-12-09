import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getDatabase, type Database } from 'firebase/database';
import { isFirebaseConfigReady } from '../multiplayer/protocol';

/**
 * Firebase Realtime Database 설정
 * --------------------------------------------------------------------------
 * 실시간 3기기 멀티플레이(스탠바이미 DISPLAY + P1 폰 + P2 폰)를 사용하려면
 * 아래 firebaseConfig에 본인 Firebase 콘솔의 웹 앱 설정값과 databaseURL을 입력하세요.
 * (기본 플레이스홀더 상태에서는 안내 배너가 표시되며, 1기기 모드는 그대로 작동합니다.)
 */
export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'YOUR_API_KEY',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'YOUR_PROJECT_ID.firebaseapp.com',
  databaseURL:
    import.meta.env.VITE_FIREBASE_DATABASE_URL ||
    'https://YOUR_PROJECT_ID-default-rtdb.firebaseio.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'YOUR_PROJECT_ID',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'YOUR_PROJECT_ID.firebasestorage.app',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || 'YOUR_MESSAGING_SENDER_ID',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || 'YOUR_APP_ID',
};

export const isFirebaseConfigured = isFirebaseConfigReady(firebaseConfig);

let cachedApp: FirebaseApp | null = null;
let cachedDb: Database | null = null;

export function getRealtimeDb(): Database | null {
  if (!isFirebaseConfigured) {
    return null;
  }
  if (cachedDb) {
    return cachedDb;
  }
  try {
    cachedApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    cachedDb = getDatabase(cachedApp);
    return cachedDb;
  } catch {
    return null;
  }
}
