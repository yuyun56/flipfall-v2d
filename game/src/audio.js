// Procedural sound, no files: every effect is an oscillator or a burst of shaped noise through one
// master gain. The context is created on the first real key press or click so browsers allow it.

export function createAudio() {
  let ctx = null;
  let master = null;
  let noise = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    const frames = Math.floor(ctx.sampleRate * 0.5);
    noise = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = noise.getChannelData(0);
    let last = 0;
    for (let i = 0; i < frames; i += 1) {
      const white = Math.random() * 2 - 1;
      last = last * 0.82 + white * 0.18;
      data[i] = last * 2.4;
    }
    return ctx;
  }

  function tone(freq, endFreq, duration, type, volume, when = 0) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + duration * 0.15);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function burst(duration, volume, filterFreq, q, when = 0) {
    const c = ensure();
    if (!c || muted || !noise) return;
    const t0 = c.currentTime + when;
    const src = c.createBufferSource();
    src.buffer = noise;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = q;
    const gain = c.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter).connect(gain).connect(master);
    src.start(t0);
    src.stop(t0 + duration + 0.02);
  }

  return {
    ensure,
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    step(soft = false) {
      burst(0.07, soft ? 0.10 : 0.2, 320 + Math.random() * 160, 1.1);
    },
    dig() {
      burst(0.16, 0.34, 180, 0.7);
      tone(120, 60, 0.12, 'triangle', 0.14);
    },
    place() {
      burst(0.08, 0.2, 460, 1.4);
      tone(220, 160, 0.08, 'square', 0.07);
    },
    jump() {
      tone(300, 460, 0.14, 'sine', 0.13);
    },
    spring() {
      tone(220, 900, 0.3, 'sine', 0.18);
      tone(440, 1600, 0.24, 'triangle', 0.08, 0.04);
    },
    flip() {
      tone(80, 720, 0.55, 'sawtooth', 0.09);
      tone(200, 120, 0.4, 'sine', 0.12, 0.1);
      burst(0.5, 0.26, 700, 0.6);
    },
    pickup() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => tone(f, f * 1.01, 0.35, 'sine', 0.16, i * 0.07));
    },
    open() {
      [261.63, 329.63, 392.0, 523.25].forEach((f, i) => tone(f, f, 1.4, 'sine', 0.1, i * 0.1));
      burst(1.1, 0.12, 900, 0.4);
    },
    bump() {
      tone(150, 60, 0.2, 'square', 0.1);
      burst(0.16, 0.16, 240, 1.2);
    },
    win() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((f, i) => tone(f, f, 0.9, 'triangle', 0.13, i * 0.13));
    },
    fall() {
      tone(600, 90, 0.7, 'sine', 0.14);
    },
  };
}
