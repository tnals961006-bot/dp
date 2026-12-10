// Use the display's existing context and mute policy. No audio downloads.
type Tone = (ctx: AudioContext, hz:number, offset:number, duration:number,
  type: OscillatorType, gain:number, endHz?:number) => void;

export function tensionAudio(context: () => AudioContext | null, tone: Tone) {
  return {
    lockAction() {
      const ctx = context();
      if (!ctx) return;
      tone(ctx, 220, 0, .09, 'triangle', .22, 110);
      tone(ctx, 150, .085, .22, 'sine', .30, 68);
    },
    heartbeatTick(seconds: number) {
      const ctx = context();
      if (!ctx) return;
      const bass = seconds <= 1 ? 82 : seconds === 2 ? 68 : 58;
      const tick = seconds <= 1 ? 1046 : 880;
      tone(ctx, bass, 0, .16, 'sine', .34, 38);
      tone(ctx, bass * .92, .15, .20, 'sine', .24, 34);
      tone(ctx, tick, 0, .045, 'triangle', .1, tick * .96);
    },
    dramaticReveal() {
      const ctx = context();
      if (!ctx) return;
      tone(ctx, 110, .14, .55, 'sine', .36, 42);
    },
  };
}
