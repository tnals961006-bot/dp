// fakefb 빌드에서만 사용. 실제 익명 계정은 생성하지 않는다.
export function getAuth() {
  return { authStateReady: async () => {}, currentUser: null };
}

export async function signInAnonymously() {
  const key = 'hdp_mock_uid';
  const uid = sessionStorage.getItem(key) ?? crypto.randomUUID();
  sessionStorage.setItem(key, uid);
  return { user: { uid } };
}
