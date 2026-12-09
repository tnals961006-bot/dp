import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initDisplayScale } from './utils/displayScale';

// 큰 TV(스탠바이미) 화면에서 자동 확대
initDisplayScale();

createRoot(document.getElementById('root')!).render(<App />);

// PWA: 배포 환경(GitHub Pages 등)에서만 서비스 워커 등록 → 홈 화면에 앱처럼 설치 + 오프라인 실행
if (import.meta.env.PROD && 'serviceWorker' in navigator && window.self === window.top) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}
