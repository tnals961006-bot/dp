import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { getDatabase, type Database } from 'firebase/database';
import { isFirebaseConfigReady } from '../multiplayer/protocol';

/**
 * Firebase Realtime Database 설정
 * --------------------------------------------------------------------------
 * 실시간 3기기 멀티플레이(스탠바이미 DISPLAY + P1 폰 + P2 폰)를 사용하려면
 * Firebase 프로젝트 'home-devils-plan'(Realtime Database, 싱가포르)에 연결되어 있습니다.
 * 웹 설정값은 원래 브라우저에 공개되는 값이며, 접근 제한은 Firebase 익명 인증과 public/database.rules.json이 담당합니다.
 */
export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyAnLEJAsrIJkZumk1u_pmfjNgir8OEVS-s',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'home-devils-plan.firebaseapp.com',
  databaseURL:
    import.meta.env.VITE_FIREBASE_DATABASE_URL ||
    'https://home-devils-plan-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'home-devils-plan',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'home-devils-plan.firebasestorage.app',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '28197714147',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:28197714147:web:71a574d550149bec5fadd6',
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

let pendingLogin: Promise<string> | null = null;

/** 멀티플레이에 진입할 때만 인증한다. 브라우저의 기존 계정을 먼저 복구한다. */
export async function getRoomUid(): Promise<string> {
  if (!getRealtimeDb() || !cachedApp) throw new Error('멀티플레이 설정을 확인해 주세요.');
  if (!pendingLogin) {
    const auth = getAuth(cachedApp);
    pendingLogin = (async () => {
      await auth.authStateReady();
      return auth.currentUser?.uid ?? (await signInAnonymously(auth)).user.uid;
    })().catch((cause) => {
      throw new Error('기기 인증에 실패했어요. 인터넷 연결과 Firebase 익명 인증 설정을 확인해 주세요.', { cause });
    }).finally(() => { pendingLogin = null; });
  }
  return pendingLogin;
}
