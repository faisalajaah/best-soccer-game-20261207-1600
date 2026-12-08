// Derby Senja — every sound is synthesised with WebAudio; no audio files.
// One job: whistle, kick, bounce and crowd noise, nothing else.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.crowdGain = null;
    this.crowdOn = false;
    this.muted = false;
  }

  // Browsers only let audio start after a gesture, so the context is
  // created lazily on the first call that follows one.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
    } catch {
      return false;
    }
    return true;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ensure() || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  // A short burst of filtered noise: the thump of a boot on the ball.
  thump(power) {
    if (!this.ensure() || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.09);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 300 + power * 900;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.25 + power * 0.45, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.1);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t0);
  }

  kick(power) {
    this.thump(power);
    this.tone(150 + power * 60, 0.08, 'sine', 0.25, 60);
  }

  bounce() {
    this.tone(220, 0.05, 'triangle', 0.12, 140);
  }

  click() {
    this.tone(660, 0.05, 'square', 0.08);
  }

  // kind: 'short' (kick-off), 'half' (two peeps), 'full' (three peeps).
  whistle(kind) {
    if (!this.ensure() || this.muted) return;
    const peeps = kind === 'full' ? [0, 0.45, 0.9] : kind === 'half' ? [0, 0.4] : [0];
    const long = kind === 'full' ? 0.55 : 0.28;
    for (const [i, delay] of peeps.entries()) {
      setTimeout(() => {
        this.tone(2350, i === peeps.length - 1 ? long : 0.22, 'square', 0.07);
        this.tone(2480, i === peeps.length - 1 ? long : 0.22, 'sine', 0.05);
      }, delay * 1000);
    }
  }

  // A crowd roar: looping noise whose volume swells, then fades out.
  cheer() {
    if (!this.ensure() || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 2.4);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // brown-ish noise, softer than white
      data[i] = last * 3.2 * Math.min(1, i / (len * 0.15));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 800;
    filter.Q.value = 0.6;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.5, t0 + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 2.4);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t0);
  }

  // A low bed of crowd murmur that runs under play; volume follows excitement.
  setCrowd(level) {
    if (!this.ensure() || this.muted) {
      if (this.crowdGain) this.crowdGain.gain.value = 0;
      return;
    }
    if (!this.crowdGain) {
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 2.4;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 500;
      filter.Q.value = 0.4;
      this.crowdGain = this.ctx.createGain();
      this.crowdGain.gain.value = 0;
      src.connect(filter).connect(this.crowdGain).connect(this.ctx.destination);
      src.start();
    }
    const target = 0.02 + level * 0.06;
    this.crowdGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.4);
  }
}
