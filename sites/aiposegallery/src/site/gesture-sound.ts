/** Local optional cue; callers must create it in response to a user gesture. */
export function createGestureSound() {
  const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Audio) throw new Error('Audio unavailable');
  const context = new Audio();
  let closed = false;
  return {
    async enable() {
      await context.resume();
      if (closed || context.state !== 'running') throw new Error('Audio unavailable');
    },
    play() {
      if (closed || context.state !== 'running') throw new Error('Audio unavailable');
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const now = context.currentTime;
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(660, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.06, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      oscillator.connect(gain); gain.connect(context.destination);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
      oscillator.start(now); oscillator.stop(now + 0.19);
    },
    close() {
      if (closed) return;
      closed = true;
      try { void context.close().catch(() => {}); } catch { /* Audio is optional. */ }
    },
  };
}
