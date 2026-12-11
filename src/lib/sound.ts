/**
 * Answer feedback sounds, synthesised with the Web Audio API (no audio files).
 * Soft and short on purpose: a warm rising chime for a right answer, a low,
 * gentle falling tone for a wrong one. On by default; the choice is stored on
 * this device only (localStorage).
 */
export const SOUND_KEY = 'alphameros-sound';

export function parseSound(value: unknown): boolean {
  return value !== 'off';
}

export function getSoundEnabled(): boolean {
  try {
    return parseSound(localStorage.getItem(SOUND_KEY));
  } catch {
    return true;
  }
}

export function setSoundEnabled(on: boolean): void {
  try {
    if (on) localStorage.removeItem(SOUND_KEY);
    else localStorage.setItem(SOUND_KEY, 'off');
  } catch {
    // Storage blocked: the choice lasts for this page only.
  }
  enabledOverride = on;
}

let enabledOverride: boolean | null = null;
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  ctx ??= new AudioContext();
  // Browsers start the context suspended until a user gesture; answers are clicks.
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

interface Note {
  freq: number;
  /** Seconds after the sound starts. */
  at: number;
  /** Seconds until the note has faded out. */
  length: number;
  gain: number;
  type?: OscillatorType;
}

function play(notes: Note[]): void {
  if (!(enabledOverride ?? getSoundEnabled())) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + 0.01;
  for (const n of notes) {
    const osc = ac.createOscillator();
    const env = ac.createGain();
    osc.type = n.type ?? 'sine';
    osc.frequency.value = n.freq;
    const start = t0 + n.at;
    // Quick fade-in (no click), then a long exponential tail like a struck bell.
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(n.gain, start + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, start + n.length);
    osc.connect(env).connect(ac.destination);
    osc.start(start);
    osc.stop(start + n.length + 0.05);
  }
}

/** Two rising notes (E5 → B5), with a faint octave for shimmer. */
export function playCorrect(): void {
  play([
    { freq: 659.25, at: 0, length: 0.35, gain: 0.09 },
    { freq: 987.77, at: 0.09, length: 0.55, gain: 0.08 },
    { freq: 1975.5, at: 0.09, length: 0.3, gain: 0.012 },
  ]);
}

/**
 * Two soft falling notes (G4 → E♭4): a nudge, not a buzzer. Each note carries
 * a quieter octave partial, so small laptop and phone speakers, which barely
 * reproduce the low fundamentals, still play it clearly.
 */
export function playWrong(): void {
  play([
    { freq: 392.0, at: 0, length: 0.3, gain: 0.1 },
    { freq: 784.0, at: 0, length: 0.2, gain: 0.035 },
    { freq: 311.13, at: 0.14, length: 0.45, gain: 0.1 },
    { freq: 622.25, at: 0.14, length: 0.3, gain: 0.035 },
  ]);
}

/** End of a lesson: a slow, soft arpeggio (C5 E5 G5 C6) that rings out. */
export function playComplete(): void {
  play([
    { freq: 523.25, at: 0, length: 0.6, gain: 0.07 },
    { freq: 659.25, at: 0.12, length: 0.6, gain: 0.07 },
    { freq: 783.99, at: 0.24, length: 0.7, gain: 0.07 },
    { freq: 1046.5, at: 0.36, length: 1.2, gain: 0.07 },
    { freq: 2093, at: 0.36, length: 0.6, gain: 0.01 },
  ]);
}
