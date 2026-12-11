let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone(
  frequency: number,
  durationMs: number,
  volume = 0.12,
  type: OscillatorType = 'sine'
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, now + durationMs / 1000);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationMs / 1000 + 0.02);
}

export function playDotBeep(enabled = true): void {
  if (!enabled) return;
  playTone(720, 95, 0.13, 'sine');
}

export function playDashBeep(enabled = true): void {
  if (!enabled) return;
  playTone(540, 260, 0.14, 'sine');
}

export function playConfirmChime(enabled = true): void {
  if (!enabled) return;
  playTone(880, 75, 0.09, 'triangle');
  setTimeout(() => playTone(1174, 110, 0.09, 'triangle'), 75);
}

export function playErrorTone(enabled = true): void {
  if (!enabled) return;
  playTone(240, 180, 0.1, 'sawtooth');
}

export function playMorseCodeAudio(
  code: string,
  enabled = true,
  onStep?: (index: number) => void
): () => void {
  if (!code) return () => {};
  let cancelled = false;
  const timers: number[] = [];

  let offset = 0;
  Array.from(code).forEach((symbol, index) => {
    const startTimer = window.setTimeout(() => {
      if (cancelled) return;
      onStep?.(index);
      if (symbol === '.') {
        playDotBeep(enabled);
      } else if (symbol === '-') {
        playDashBeep(enabled);
      }
    }, offset);
    timers.push(startTimer);
    offset += symbol === '-' ? 360 : 210;
  });

  const endTimer = window.setTimeout(() => {
    if (!cancelled) onStep?.(-1);
  }, offset + 80);
  timers.push(endTimer);

  return () => {
    cancelled = true;
    timers.forEach((id) => window.clearTimeout(id));
  };
}

export interface SpeechCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
}

export function speakAloud(
  text: string,
  rate = 0.95,
  callbacks?: SpeechCallbacks
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  const trimmed = text.trim();
  if (!trimmed) return false;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(trimmed);
  utterance.rate = rate;
  utterance.pitch = 1.0;
  utterance.volume = 1.0;
  if (callbacks?.onStart) {
    utterance.onstart = callbacks.onStart;
  }
  if (callbacks?.onEnd) {
    utterance.onend = callbacks.onEnd;
    utterance.onerror = callbacks.onEnd;
  }
  window.speechSynthesis.speak(utterance);
  return true;
}

export function pauseSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.pause();
  }
}

export function resumeSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.resume();
  }
}

export function stopSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
