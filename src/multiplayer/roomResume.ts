/** 잠금 해제, 다른 앱에서 돌아오기, 뒤로 가기 캐시 복원 및 망 전환을 한곳에서 받는다. */
export function onRoomResume(resume: () => void) {
  const visible = () => {
    if (document.visibilityState === 'visible' && navigator.onLine !== false) resume();
  };
  const pageShow = (event: PageTransitionEvent) => {
    if (event.persisted) visible();
  };
  document.addEventListener('visibilitychange', visible);
  window.addEventListener('online', visible);
  window.addEventListener('pageshow', pageShow);
  return () => {
    document.removeEventListener('visibilitychange', visible);
    window.removeEventListener('online', visible);
    window.removeEventListener('pageshow', pageShow);
  };
}

export function isConnectionError(error: unknown) {
  const e = error as { code?: string; message?: string; cause?: { code?: string; message?: string } };
  return /offline|disconnect|network|unavailable|timeout|timed out|failed to fetch|connection lost/i
    .test(`${e?.code} ${e?.message} ${e?.cause?.code} ${e?.cause?.message}`);
}
