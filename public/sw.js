// 오프라인 플레이용 서비스 워커: 한 번 접속하면 1기기(패스 앤 플레이) 모드는 인터넷 없이도 실행됩니다.
const CACHE = 'hdp-v3';
const CORE = ['./', './index.html', './class.html', './manifest.webmanifest', './icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE);
    // 첫 방문 때는 앱 코드가 워커보다 먼저 로드된다. 오프라인 새로고침에 필요한 진입 파일도 저장한다.
    const html = (await Promise.all(['./index.html','./class.html'].map(async key => (await cache.match(key)).text()))).join(' ');
    const assets = Array.from(html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+\.(?:js|css))"/g), m => m[1]);
    await cache.addAll([...new Set(assets)]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k === 'hdp-v1' || k === 'hdp-v2').map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!sameOrigin && !isFont) return; // Firebase 등 실시간 통신은 캐시하지 않음

  if (req.mode === 'navigate') {
    const root = new URL(self.registration.scope).pathname;
    const classroom = url.pathname === root + 'class.html' || url.pathname === root + 'class';
    if (!classroom && url.pathname !== root && url.pathname !== root + 'index.html') return;
    const entry = classroom ? './class.html' : './index.html';
    // 페이지는 최신 버전 우선, 오프라인이면 캐시
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(entry, copy));
          }
          return res;
        })
        .catch(() => caches.match(entry))
    );
    return;
  }

  // JS/CSS/폰트(파일명에 해시 포함)는 캐시 우선
  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok || res.type === 'opaque') {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
    )
  );
});
