/**
 * Safe Web Vibration API helpers for smartphone controllers & turn arrival cues.
 * Silently no-ops on desktop browsers or restricted environments.
 */
export function vibrateTurnArrival(): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([30, 50, 30]);
    } catch {
      // Ignore browser vibration restrictions
    }
  }
}

export function vibrateConfirm(): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(40);
    } catch {
      // Ignore browser vibration restrictions
    }
  }
}
