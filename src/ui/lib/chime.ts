// A soft three-note chime made with the Web Audio API: no sound file to
// download, nothing extra in the bundle.
//
// Browsers only allow audio after the user has tapped something, so
// prepareChime() is called from the Start button. The chime that plays
// 25 minutes later then reuses that already-unlocked AudioContext.

let ctx: AudioContext | null = null;

export function prepareChime(): void {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
  } catch {
    // No Web Audio support: the timer still works, just silently.
  }
}

export function playChime(): void {
  const audio = ctx;
  if (!audio) return;
  const t0 = audio.currentTime;
  const notes = [523.25, 659.25, 783.99]; // C5, E5, G5: a gentle major chord, rising

  notes.forEach((freq, i) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const start = t0 + i * 0.18;
    osc.type = 'sine';
    osc.frequency.value = freq;
    // Quick fade in, slow fade out: soft instead of a harsh beep.
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.2, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);
    osc.connect(gain).connect(audio.destination);
    osc.start(start);
    osc.stop(start + 1);
  });
}
