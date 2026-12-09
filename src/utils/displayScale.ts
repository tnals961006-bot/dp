/**
 * 화면 배율 (스탠바이미 같은 큰 TV 화면에서 글자·카드가 너무 작게 보이는 문제 해결)
 * - LG webOS(스탠바이미) 등 TV 브라우저는 자동으로 화면 폭에 맞게 확대
 * - 사용자가 로비의 화면 크기 버튼으로 직접 고르면 그 값을 기기에 저장
 */
const STORAGE_KEY = 'hdp_ui_scale';
export const SCALE_STEPS = [1, 1.15, 1.3, 1.45, 1.6, 1.75] as const;

function isTvBrowser(): boolean {
  const ua = navigator.userAgent || '';
  return /web0s|webos|smart-?tv|smarttv|netcast|tizen|hbbtv|bravia|androidtv|googletv|crkey/i.test(ua);
}

export function getAutoScale(): number {
  const w = window.innerWidth;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  // 큰 화면이면서 TV 브라우저이거나 터치 대화면(스탠바이미)일 때만 자동 확대
  if (w < 1500 || !(isTvBrowser() || coarse)) return 1;
  const fit = w / 1240; // 본문 최대 폭(약 1150px)이 화면을 넉넉히 채우도록
  return Math.max(1, Math.min(1.75, Math.round(fit * 20) / 20));
}

export function getSavedScale(): number | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (!v) return null;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0.8 && n <= 2 ? n : null;
  } catch {
    return null;
  }
}

export function saveScale(scale: number | null): void {
  try {
    if (scale === null) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, String(scale));
  } catch {
    /* 저장 불가 환경은 무시 */
  }
}

export function getCurrentScale(): number {
  return getSavedScale() ?? getAutoScale();
}

export function applyScale(scale: number = getCurrentScale()): void {
  const root = document.documentElement as HTMLElement & { style: CSSStyleDeclaration & { zoom?: string } };
  root.style.zoom = scale === 1 ? '' : String(scale);
  root.dataset.uiScale = String(scale);
  window.dispatchEvent(new CustomEvent('hdp-ui-scale', { detail: scale }));
}

export function initDisplayScale(): void {
  applyScale();
  let t: number | undefined;
  window.addEventListener('resize', () => {
    window.clearTimeout(t);
    t = window.setTimeout(() => {
      if (getSavedScale() === null) applyScale();
    }, 200);
  });
}
