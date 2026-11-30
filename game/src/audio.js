// All sound is synthesized on the fly with WebAudio: no audio files, no network. The context is
// created on the first gesture so browsers allow it to start.

export class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
  }

  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  blip(freq, dur, { type = 'sine', gain = 0.22, to = null, delay = 0 } = {}) {
    if (!this.enabled) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  noise(dur, { gain = 0.2, freq = 900, q = 1, sweep = null, delay = 0 } = {}) {
    if (!this.enabled) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq, t0);
    filter.Q.value = q;
    if (sweep !== null) filter.frequency.exponentialRampToValueAtTime(Math.max(40, sweep), t0 + dur);
    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(env).connect(this.master);
    src.start(t0);
  }

  mine() {
    this.noise(0.1, { gain: 0.24, freq: 1100, sweep: 380 });
    this.blip(120, 0.09, { type: 'triangle', gain: 0.16, to: 70 });
  }

  place() {
    this.blip(300, 0.1, { type: 'triangle', gain: 0.2, to: 190 });
    this.noise(0.05, { gain: 0.1, freq: 1800 });
  }

  pickup() {
    this.blip(740, 0.09, { type: 'triangle', gain: 0.18 });
    this.blip(1110, 0.11, { type: 'triangle', gain: 0.16, delay: 0.07 });
    this.blip(1480, 0.18, { type: 'sine', gain: 0.13, delay: 0.14 });
  }

  warning() {
    this.blip(560, 0.13, { type: 'square', gain: 0.12, to: 420 });
    this.blip(560, 0.13, { type: 'square', gain: 0.1, to: 420, delay: 0.2 });
  }

  tick() {
    this.blip(880, 0.045, { type: 'square', gain: 0.05 });
  }

  crumble() {
    this.noise(1.5, { gain: 0.34, freq: 700, sweep: 90, q: 0.7 });
    this.blip(74, 1.1, { type: 'sine', gain: 0.22, to: 34 });
    this.noise(0.5, { gain: 0.16, freq: 2600, sweep: 300, delay: 0.1 });
  }

  win() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => this.blip(n, 0.5, { type: 'triangle', gain: 0.16, delay: i * 0.12 }));
    this.blip(1568, 0.9, { type: 'sine', gain: 0.1, delay: 0.5 });
  }

  lose() {
    const notes = [392, 330, 262, 196];
    notes.forEach((n, i) => this.blip(n, 0.5, { type: 'triangle', gain: 0.16, delay: i * 0.16 }));
    this.noise(1.2, { gain: 0.2, freq: 400, sweep: 60, delay: 0.2 });
  }
}
