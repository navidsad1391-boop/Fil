// Synthesized Web Audio sound effects for Wizard's Chess (no external files needed)
class SoundFX {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  // Heavy stone scraping across dungeon floor
  playStoneSlide() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const duration = 0.42;

    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.6;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(160, now);
    filter.frequency.linearRampToValueAtTime(240, now + duration * 0.6);
    filter.frequency.linearRampToValueAtTime(110, now + duration);
    filter.Q.value = 2.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);

    // Final heavy thud
    const osc = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95, now + duration - 0.06);
    osc.frequency.exponentialRampToValueAtTime(35, now + duration + 0.14);
    thudGain.gain.setValueAtTime(0.35, now + duration - 0.06);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + duration + 0.15);
    osc.connect(thudGain);
    thudGain.connect(this.ctx.destination);
    osc.start(now + duration - 0.06);
    osc.stop(now + duration + 0.16);
  }

  // Sword clang + violent stone shattering explosion!
  playShatter() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;

    // 1. Metallic sword slash/clang
    const clang = this.ctx.createOscillator();
    const clang2 = this.ctx.createOscillator();
    const clangGain = this.ctx.createGain();
    clang.type = 'triangle';
    clang2.type = 'sawtooth';
    clang.frequency.setValueAtTime(920, now);
    clang.frequency.exponentialRampToValueAtTime(260, now + 0.22);
    clang2.frequency.setValueAtTime(1380, now);
    clang2.frequency.exponentialRampToValueAtTime(410, now + 0.18);

    clangGain.gain.setValueAtTime(0.35, now);
    clangGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    clang.connect(clangGain);
    clang2.connect(clangGain);
    clangGain.connect(this.ctx.destination);
    clang.start(now);
    clang2.start(now);
    clang.stop(now + 0.26);
    clang2.stop(now + 0.26);

    // 2. Massive stone impact boom
    const boom = this.ctx.createOscillator();
    const boomGain = this.ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(150, now + 0.04);
    boom.frequency.exponentialRampToValueAtTime(28, now + 0.55);
    boomGain.gain.setValueAtTime(0.75, now + 0.04);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    boom.connect(boomGain);
    boomGain.connect(this.ctx.destination);
    boom.start(now + 0.04);
    boom.stop(now + 0.6);

    // 3. Crumbling rock debris bursts
    const dur = 0.75;
    const bufSize = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      const env = Math.pow(1 - i / bufSize, 1.5);
      // Crackle spikes for falling stone chunks
      const crackle = Math.random() > 0.96 ? 2.2 : 0.65;
      data[i] = (Math.random() * 2 - 1) * env * crackle;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, now + 0.05);
    filter.frequency.exponentialRampToValueAtTime(280, now + dur);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.65, now + 0.05);
    nGain.gain.exponentialRampToValueAtTime(0.01, now + dur);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.ctx.destination);
    noise.start(now + 0.05);
  }

  // Dramatic Check / Checkmate horn
  playCheck(isMate = false) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = isMate ? [220, 277.18, 329.63, 440] : [293.66, 220];
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;

      const t = now + idx * (isMate ? 0.14 : 0.12);
      const len = isMate ? 0.65 : 0.32;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.2, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + len);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + len + 0.02);
    });
  }

  playSelect() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.09);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }
}

export const soundFX = new SoundFX();
