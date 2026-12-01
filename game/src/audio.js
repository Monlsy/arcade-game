// Synthesised sound: every effect is a small WebAudio patch, no audio files.
// The context is created on the first user gesture, so autoplay rules never bite.
export function createAudio() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') void ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone({ freq, endFreq, dur, type = 'square', vol = 1, when = 0 }) {
    if (!ensure() || !ctx || !master) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise({ dur, vol = 1, freq = 1200, when = 0 }) {
    if (!ensure() || !ctx || !master) return;
    const t0 = ctx.currentTime + when;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  return {
    /** Call from any user gesture so the context is allowed to start. */
    unlock() {
      ensure();
    },
    shoot() {
      tone({ freq: 880, endFreq: 220, dur: 0.07, type: 'square', vol: 0.25 });
    },
    kill() {
      noise({ dur: 0.18, vol: 0.6, freq: 900 });
      tone({ freq: 220, endFreq: 55, dur: 0.22, type: 'sawtooth', vol: 0.4 });
    },
    graze() {
      tone({ freq: 1568, dur: 0.09, type: 'sine', vol: 0.5 });
      tone({ freq: 2093, dur: 0.12, type: 'sine', vol: 0.35, when: 0.05 });
    },
    hit() {
      tone({ freq: 160, endFreq: 40, dur: 0.4, type: 'sawtooth', vol: 0.7 });
      noise({ dur: 0.3, vol: 0.5, freq: 500 });
    },
    pickup() {
      tone({ freq: 523, dur: 0.08, type: 'sine', vol: 0.5 });
      tone({ freq: 784, dur: 0.1, type: 'sine', vol: 0.5, when: 0.07 });
      tone({ freq: 1047, dur: 0.14, type: 'sine', vol: 0.45, when: 0.14 });
    },
    wave() {
      tone({ freq: 392, dur: 0.16, type: 'triangle', vol: 0.55 });
      tone({ freq: 523, dur: 0.16, type: 'triangle', vol: 0.55, when: 0.14 });
      tone({ freq: 659, dur: 0.28, type: 'triangle', vol: 0.55, when: 0.28 });
    },
    shieldBlock() {
      tone({ freq: 1200, endFreq: 300, dur: 0.15, type: 'triangle', vol: 0.5 });
    },
    over() {
      const notes = [392, 330, 262, 196];
      notes.forEach((f, i) => tone({ freq: f, dur: 0.34, type: 'triangle', vol: 0.55, when: i * 0.3 }));
    },
  };
}
