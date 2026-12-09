import confetti from 'canvas-confetti';
import type { PlayerRole } from '../multiplayer/types';

const CONFETTI_PALETTES: Record<PlayerRole, string[]> = {
  p1: ['#D4A84B', '#F2D675', '#FFF1C1', '#9E7828'],
  p2: ['#6B8CAE', '#93B5D6', '#CFE3F5', '#476582'],
};

/**
 * Fires luxury gold (P1) or steel-blue (P2) confetti bursts.
 * Intended for DISPLAY and 1-device mode only (skipped on reduced-motion preference).
 */
export function fireConfetti(winner: PlayerRole, isFinal = false): void {
  if (typeof window === 'undefined') return;
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return;
  }

  const colors = CONFETTI_PALETTES[winner];

  try {
    void confetti({
      particleCount: isFinal ? 110 : 70,
      spread: isFinal ? 85 : 68,
      origin: { y: 0.58 },
      colors,
      disableForReducedMotion: true,
    });

    if (isFinal) {
      window.setTimeout(() => {
        try {
          void confetti({
            particleCount: 55,
            angle: 60,
            spread: 58,
            origin: { x: 0.08, y: 0.65 },
            colors,
            disableForReducedMotion: true,
          });
          void confetti({
            particleCount: 55,
            angle: 120,
            spread: 58,
            origin: { x: 0.92, y: 0.65 },
            colors,
            disableForReducedMotion: true,
          });
        } catch {
          // Ignore canvas errors in restricted contexts
        }
      }, 260);
    }
  } catch {
    // Safely no-op if canvas context is unavailable
  }
}
