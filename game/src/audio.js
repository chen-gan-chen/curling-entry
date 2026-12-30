// Every sound is synthesised with WebAudio — no files, no network. Granite clacks, the low
// rumble of a sliding stone, broom swishes and a little cabin-piano chime when points land.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let slideNodes = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(ctx.destination);
    return true;
  }

  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, Math.max(1, ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function tone(freq, seconds, type, gain, when = 0, slideTo = null) {
    if (!ensure()) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(gain, t + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(env).connect(master);
    osc.start(t);
    osc.stop(t + seconds + 0.05);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.8;
      return muted;
    },
    get muted() {
      return muted;
    },
    click() {
      tone(660, 0.07, 'triangle', 0.12);
    },
    release() {
      tone(196, 0.22, 'sine', 0.16, 0, 147);
    },
    /** Granite on granite: a bright knock whose weight follows the hit. */
    clack(strength) {
      if (!ensure()) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(0.09);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1900 + strength * 1400;
      filter.Q.value = 7;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.12 + strength * 0.5, t);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      src.connect(filter).connect(env).connect(master);
      src.start(t);
      tone(420 + strength * 260, 0.09, 'sine', 0.05 + strength * 0.12);
    },
    /** The stone's travelling rumble; call setSlide(speed) each frame, stopSlide() at rest. */
    startSlide() {
      if (!ensure() || slideNodes) return;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(2);
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(master);
      src.start();
      slideNodes = { src, filter, gain };
    },
    setSlide(speed, sweeping) {
      if (!slideNodes || !ctx) return;
      const level = Math.min(0.16, speed / 2600) + (sweeping > 0 ? 0.035 * sweeping : 0);
      slideNodes.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.06);
      slideNodes.filter.frequency.setTargetAtTime(240 + speed * 0.9 + sweeping * 500, ctx.currentTime, 0.06);
    },
    stopSlide() {
      if (!slideNodes || !ctx) return;
      const nodes = slideNodes;
      slideNodes = null;
      nodes.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      window.setTimeout(() => {
        try { nodes.src.stop(); } catch { /* already stopped */ }
      }, 350);
    },
    /** Broom swish, pitched by how hard the sweeping is. */
    swish(intensity) {
      if (!ensure()) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(0.16);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, t);
      filter.frequency.linearRampToValueAtTime(1500 + intensity * 700, t + 0.13);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.02 + intensity * 0.07, t);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      src.connect(filter).connect(env).connect(master);
      src.start(t);
    },
    score(points) {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      for (let i = 0; i < Math.min(4, 1 + points); i++) tone(notes[i], 0.5, 'triangle', 0.14, i * 0.11);
    },
    concede() {
      tone(392, 0.4, 'triangle', 0.1);
      tone(311, 0.55, 'triangle', 0.1, 0.16);
    },
    fanfare() {
      [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.7, 'triangle', 0.15, i * 0.13));
    },
  };
}
