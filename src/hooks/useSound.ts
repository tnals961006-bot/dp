import { tensionAudio } from '../utils/tensionAudio';
import { useCallback, useRef } from 'react';
import { useLocalStorage } from './useLocalStorage';
import type { SoundEffects } from '../games/types';

function createAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) {
    return null;
  }
  try {
    return new AudioCtx();
  } catch {
    return null;
  }
}

export interface UseSoundOptions {
  /** In 3-device multiplayer, set false on Phone controllers so only DISPLAY plays audio */
  enabled?: boolean;
}

export function useSound(options: UseSoundOptions = {}): SoundEffects {
  const { enabled = true } = options;
  const [isMuted, setIsMuted] = useLocalStorage<boolean>(
    'hdp_sound_muted',
    false
  );
  const ctxRef = useRef<AudioContext | null>(null);

  const getContext = useCallback((): AudioContext | null => {
    if (!enabled || isMuted) {
      return null;
    }
    if (!ctxRef.current) {
      ctxRef.current = createAudioContext();
    }
    const ctx = ctxRef.current;
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
    return ctx;
  }, [enabled, isMuted]);

  const scheduleTone = useCallback(
    (
      ctx: AudioContext,
      freq: number,
      startOffset: number,
      duration: number,
      type: OscillatorType,
      peakGain: number,
      endFreq?: number
    ) => {
      const now = ctx.currentTime + startOffset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(20, endFreq),
          now + duration
        );
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    },
    []
  );

  const scheduleNoiseBurst = useCallback(
    (
      ctx: AudioContext,
      startOffset: number,
      duration: number,
      filterFreq: number,
      peakGain: number
    ) => {
      const sampleRate = ctx.sampleRate;
      const length = Math.max(1, Math.floor(sampleRate * duration));
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = 1.6;

      const gain = ctx.createGain();
      const now = ctx.currentTime + startOffset;
      gain.gain.setValueAtTime(peakGain, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start(now);
      source.stop(now + duration + 0.01);
    },
    []
  );

  const click = useCallback(() => {
    const ctx = getContext();
    if (!ctx) return;
    scheduleTone(ctx, 640, 0, 0.045, 'triangle', 0.085, 320);
    scheduleTone(ctx, 1280, 0, 0.02, 'sine', 0.035, 840);
  }, [getContext, scheduleTone]);

  const cardFlip = useCallback(() => {
    const ctx = getContext();
    if (!ctx) return;
    scheduleNoiseBurst(ctx, 0, 0.075, 1900, 0.08);
    scheduleTone(ctx, 420, 0.015, 0.06, 'triangle', 0.055, 760);
  }, [getContext, scheduleNoiseBurst, scheduleTone]);

  const countdownTick = useCallback(
    (remainingSeconds?: number) => {
      const ctx = getContext();
      if (!ctx) return;
      const urgent = remainingSeconds !== undefined && remainingSeconds <= 1;
      const baseFreq = urgent ? 1174.66 : remainingSeconds === 2 ? 987.77 : 880;
      scheduleTone(ctx, baseFreq, 0, urgent ? 0.14 : 0.085, 'sine', 0.095, baseFreq * 0.92);
      scheduleTone(ctx, baseFreq * 0.5, 0, 0.09, 'triangle', 0.045);
    },
    [getContext, scheduleTone]
  );

  const reveal = useCallback(() => {
    const ctx = getContext();
    if (!ctx) return;
    scheduleTone(ctx, 392, 0, 0.18, 'triangle', 0.08, 523.25);
    scheduleTone(ctx, 587.33, 0.06, 0.24, 'sine', 0.095, 783.99);
    scheduleTone(ctx, 1174.66, 0.12, 0.28, 'sine', 0.065);
  }, [getContext, scheduleTone]);

  const roundWin = useCallback(() => {
    const ctx = getContext();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      scheduleTone(ctx, freq, idx * 0.075, 0.3, 'triangle', 0.095);
    });
  }, [getContext, scheduleTone]);

  const gameVictory = useCallback(() => {
    const ctx = getContext();
    if (!ctx) return;
    const chord = [
      { f: 523.25, t: 0, d: 0.45 },
      { f: 659.25, t: 0.08, d: 0.45 },
      { f: 783.99, t: 0.16, d: 0.48 },
      { f: 1046.5, t: 0.26, d: 0.65 },
      { f: 1318.51, t: 0.36, d: 0.72 },
    ];
    chord.forEach(({ f, t, d }) => {
      scheduleTone(ctx, f, t, d, 'triangle', 0.095);
      scheduleTone(ctx, f * 0.5, t, d, 'sine', 0.05);
    });
  }, [getContext, scheduleTone]);

  const playCurtain = useCallback(() => {
    const ctx = getContext();
    if (!ctx) return;
    scheduleTone(ctx, 260, 0, 0.16, 'sine', 0.09, 390);
    scheduleTone(ctx, 390, 0.08, 0.18, 'triangle', 0.06, 520);
  }, [getContext, scheduleTone]);

  const playPiece = useCallback(() => {
    const ctx = getContext();
    if (!ctx) return;
    scheduleTone(ctx, 1046.5, 0, 0.14, 'triangle', 0.09);
    scheduleTone(ctx, 1318.5, 0.07, 0.22, 'sine', 0.1);
  }, [getContext, scheduleTone]);

  const playLose = useCallback(() => {
    const ctx = getContext();
    if (!ctx) return;
    const notes = [349.23, 311.13, 277.18, 220];
    notes.forEach((freq, idx) => {
      scheduleTone(ctx, freq, idx * 0.11, 0.28, 'sawtooth', 0.06);
    });
  }, [getContext, scheduleTone]);

  const toggleMute = useCallback(() => {
    if (enabled && isMuted) {
      ctxRef.current ??= createAudioContext();
      void ctxRef.current?.resume().catch(() => undefined);
    }
    setIsMuted((prev) => !prev);
  }, [enabled, isMuted, setIsMuted]);

  return {
    audioReady: ctxRef.current?.state === 'running',
    ...tensionAudio(() => {
      if (document.hidden) return null;
      const ctx = getContext();
      return ctx?.state === 'running' ? ctx : null;
    }, scheduleTone),
    isMuted,
    toggleMute,
    playClick: click,
    playTimer: () => countdownTick(),
    playWin: roundWin,
    playLose,
    playCurtain,
    playPiece,
    click,
    cardFlip,
    countdownTick,
    reveal,
    roundWin,
    gameVictory,
  };
}
