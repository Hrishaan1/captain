export type SoundName = 'toggle' | 'copy' | 'lock' | 'reveal' | 'pick' | 'complete';

let enabled = false;
let context: AudioContext | null = null;

export function setSoundEnabled(value: boolean): void {
  enabled = value;
}

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!context) {
      const Ctor =
        window.AudioContext ??
        (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    }
    if (context.state === 'suspended') void context.resume();
    return context;
  } catch {
    return null;
  }
}

function tone(
  ctx: AudioContext,
  frequency: number,
  start: number,
  duration: number,
  type: OscillatorType = 'triangle',
  volume = 0.04,
): void {
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.03);
}

/**
 * Small synthesized broadcast sounds. No audio files and no network.
 * Every call is silent unless the user turned sound on.
 */
export function playSound(name: SoundName): void {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  try {
    switch (name) {
      case 'toggle':
        tone(ctx, 660, t, 0.09, 'triangle', 0.035);
        tone(ctx, 990, t + 0.08, 0.13, 'triangle', 0.035);
        break;
      case 'copy':
        tone(ctx, 880, t, 0.07, 'sine', 0.03);
        tone(ctx, 1174.66, t + 0.07, 0.1, 'sine', 0.03);
        break;
      case 'lock':
        tone(ctx, 196, t, 0.09, 'square', 0.018);
        tone(ctx, 392, t + 0.06, 0.1, 'triangle', 0.03);
        break;
      case 'pick':
        tone(ctx, 329.63, t, 0.11, 'triangle', 0.045);
        tone(ctx, 493.88, t + 0.085, 0.18, 'triangle', 0.04);
        break;
      case 'reveal':
        [392, 523.25, 659.25, 783.99].forEach((frequency, index) => {
          tone(ctx, frequency, t + index * 0.095, 0.3, 'triangle', 0.04);
        });
        break;
      case 'complete':
        [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((frequency, index) => {
          tone(ctx, frequency, t + index * 0.1, 0.36, 'triangle', 0.038);
        });
        break;
    }
  } catch {
    // Audio is optional. Ignore browser audio errors.
  }
}
