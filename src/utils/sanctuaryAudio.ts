let sharedCtx: AudioContext | null = null;

function scheduleChime(ctx: AudioContext, freqHz: number): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const overtone = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freqHz, now);

  overtone.type = 'triangle';
  overtone.frequency.setValueAtTime(freqHz * 2, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.055, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

  osc.connect(gain);
  overtone.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  overtone.start(now);
  osc.stop(now + 0.3);
  overtone.stop(now + 0.3);
}

export function playTesseraChime(freqHz: number, enabled: boolean): void {
  if (!enabled) return;
  try {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;

    sharedCtx ??= new AudioCtor();
    const ctx = sharedCtx;

    if (ctx.state === 'suspended') {
      // Wait for resume so currentTime is running before scheduling oscillators.
      ctx
        .resume()
        .then(() => scheduleChime(ctx, freqHz))
        .catch(() => {
          // Autoplay policy blocked the context; stay silent.
        });
      return;
    }

    scheduleChime(ctx, freqHz);
  } catch {
    // Ignore audio context blocks silently
  }
}
