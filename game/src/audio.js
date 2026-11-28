// Every sound FALLAWAY ISLE makes, synthesised on the spot with WebAudio: a gritty crunch for a
// mined block, a wooden knock for a placed one, a bright chime for a crystal shard, a long low roll
// for a crumble slice, and a rising or a falling figure for the two endings. No audio files, no
// network. The context is created on the first sound, so a page that is only looked at stays silent
// and a browser that blocks audio before a gesture simply plays nothing.

const NOISE_SECONDS = 1.2;

/** One buffer of white noise, reused by every percussive sound. */
function buildNoise(context) {
  const length = Math.floor(context.sampleRate * NOISE_SECONDS);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
  return buffer;
}

/** The isle's sound bank; every method is safe to call before any gesture has unlocked audio. */
export function createAudio() {
  let context = null;
  let master = null;
  let noise = null;

  function ensure() {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    if (!context) {
      try {
        context = new Ctor();
        master = context.createGain();
        master.gain.value = 0.42;
        master.connect(context.destination);
        noise = buildNoise(context);
      } catch {
        context = null;
        return null;
      }
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }

  /** One shaped oscillator note. `glide` is the frequency multiplier at the end of the note. */
  function beep(frequency, delay, duration, { type = 'sine', peak = 0.2, glide = 1 } = {}) {
    if (!ensure()) return;
    try {
      const start = context.currentTime + delay;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      if (glide !== 1) {
        oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, frequency * glide), start + duration);
      }
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain).connect(master);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.02);
    } catch {
      // A lost context must never take the round down with it.
    }
  }

  /** A filtered burst of noise, the body of every crunch and rumble. */
  function burst(delay, duration, { peak = 0.25, cutoff = 1800, sweepTo = 0, attack = 0.005 } = {}) {
    if (!ensure()) return;
    try {
      const start = context.currentTime + delay;
      const source = context.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, start);
      if (sweepTo > 0) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(30, sweepTo), start + duration);
      }
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      source.connect(filter).connect(gain).connect(master);
      source.start(start);
      source.stop(start + duration + 0.02);
    } catch {
      // Same as beep: audio is a nicety, never a failure.
    }
  }

  return {
    /** Resume the context from a click or key, for browsers that start it suspended. */
    unlock: ensure,

    /** Mining: a short, gritty bite of stone with a dull thump under it. */
    dig() {
      burst(0, 0.16, { peak: 0.34, cutoff: 2200, sweepTo: 420 });
      beep(150, 0, 0.12, { type: 'triangle', peak: 0.16, glide: 0.55 });
    },

    /** Placing: a wooden knock, shorter and rounder than a dig. */
    place() {
      burst(0, 0.07, { peak: 0.16, cutoff: 1200, sweepTo: 300 });
      beep(196, 0, 0.11, { type: 'square', peak: 0.07, glide: 0.72 });
    },

    /** Banking a crystal shard: two bright notes climbing. */
    pickup() {
      beep(880, 0, 0.12, { type: 'triangle', peak: 0.15 });
      beep(1320, 0.075, 0.26, { type: 'triangle', peak: 0.13 });
    },

    /** A crumble slice: a long low roll, louder when more of the isle lets go. */
    rumble(blocks = 1) {
      const weight = Math.min(1.5, 0.75 + blocks / 400);
      burst(0, 1.9, { peak: 0.26 * weight, cutoff: 520, sweepTo: 55, attack: 0.045 });
      burst(0.12, 1.5, { peak: 0.15 * weight, cutoff: 190, sweepTo: 40, attack: 0.09 });
      beep(64, 0, 1.1, { type: 'sine', peak: 0.12 * weight, glide: 0.6 });
    },

    /** ISLE SAVED: a four-note rise, warm and final. */
    win() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((frequency, index) => {
        beep(frequency, index * 0.115, 0.5, { type: 'triangle', peak: 0.14 });
        beep(frequency / 2, index * 0.115, 0.55, { type: 'sine', peak: 0.06 });
      });
      beep(1567.98, 0.5, 0.8, { type: 'sine', peak: 0.08 });
    },

    /** THE ISLE FELL: three notes walking down, and a long slide into the sky. */
    lose() {
      const notes = [392, 329.63, 261.63];
      notes.forEach((frequency, index) => {
        beep(frequency, index * 0.19, 0.45, { type: 'triangle', peak: 0.12 });
      });
      beep(130.81, 0.5, 1.6, { type: 'sine', peak: 0.14, glide: 0.42 });
      burst(0.45, 1.8, { peak: 0.1, cutoff: 380, sweepTo: 45, attack: 0.2 });
    },
  };
}
