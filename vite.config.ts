import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(({ mode }) => {
  // 테스트 전용: `vite build --mode fakefb` 이면 Firebase를 탭 간 가짜 DB로 대체 (배포 빌드에는 영향 없음)
  const fakeFb: Record<string, string> = mode === 'fakefb'
    ? {
        'firebase/database': path.resolve(__dirname, 'test-support/fakeFirebaseDatabase.ts'),
        'firebase/auth': path.resolve(__dirname, 'test-support/fakeFirebaseAuth.ts'),
        'firebase/app': path.resolve(__dirname, 'test-support/fakeFirebaseApp.ts'),
      }
    : {};
  return {
    // GitHub Pages(/dp/) 등 하위 경로에서도 동작하도록 상대 경로로 빌드
    base: './',
    build: {rollupOptions: {input: {home: path.resolve(__dirname, 'index.html'), classroom: path.resolve(__dirname, 'class.html')}}},
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        ...fakeFb,
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
