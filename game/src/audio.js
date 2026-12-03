// Sound for APEXLINE, all synthesised with WebAudio — no audio files.
// A small engine hum that follows speed, filtered noise for drift, thuds for
// contact, blips for coins and beeps for the countdown. Everything routes
// through one gain node so M (or the speaker button) silences the lot.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let driftNode = null;
  let driftGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return false;
    }
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    // Engine: a sawtooth through a lowpass, gain tied to throttle.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(master);
    engineOsc.start();
    // Drift: looped noise through a bandpass, silent until the tyres slide.
    const len = ctx.sampleRate * 1.2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    driftNode = ctx.createBufferSource();
    driftNode.buffer = buf;
    driftNode.loop = true;
    const driftFilter = ctx.createBiquadFilter();
    driftFilter.type = 'bandpass';
    driftFilter.frequency.value = 900;
    driftGain = ctx.createGain();
    driftGain.gain.value = 0;
    driftNode.connect(driftFilter).connect(driftGain).connect(master);
    driftNode.start();
    return true;
  }

  function tone(freq, dur, type = 'sine', vol = 0.3, when = 0, slideTo = null) {
    if (!ensure()) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, vol, freq) {
    if (!ensure()) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(filter).connect(g).connect(master);
    src.start();
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.02);
      return muted;
    },
    // Called every frame while racing: speed 0..~450, throttle -1..1.
    engine(speed, throttle, drifting) {
      if (!ctx || !engineOsc) return;
      const t = ctx.currentTime;
      const rpm = 55 + Math.abs(speed) * 0.55 + Math.max(0, throttle) * 22;
      engineOsc.frequency.setTargetAtTime(rpm, t, 0.06);
      engineGain.gain.setTargetAtTime(0.028 + Math.abs(throttle) * 0.035 + Math.abs(speed) / 450 * 0.02, t, 0.09);
      driftGain.gain.setTargetAtTime(drifting ? 0.11 : 0, t, 0.05);
    },
    engineIdle() {
      if (!ctx || !engineGain) return;
      const t = ctx.currentTime;
      engineGain.gain.setTargetAtTime(0, t, 0.1);
      if (driftGain) driftGain.gain.setTargetAtTime(0, t, 0.05);
    },
    beep(final) { tone(final ? 880 : 440, final ? 0.34 : 0.16, 'square', 0.16); },
    coin() { tone(1180, 0.07, 'sine', 0.22); tone(1760, 0.11, 'sine', 0.2, 0.06); },
    bump(strength) { noiseBurst(0.14, 0.25 * strength + 0.05, 500); tone(70, 0.16, 'sine', 0.3 * strength, 0, 40); },
    buy() { tone(660, 0.09, 'triangle', 0.25); tone(990, 0.14, 'triangle', 0.25, 0.08); },
    denied() { tone(160, 0.16, 'square', 0.14); },
    fanfare() {
      const notes = [523, 659, 784, 1047, 784, 1047];
      notes.forEach((f, i) => tone(f, 0.22, 'triangle', 0.24, i * 0.13));
    },
    click() { tone(840, 0.05, 'sine', 0.12); },
  };
}
