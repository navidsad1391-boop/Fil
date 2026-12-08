// Synthesized Cinematic Web Audio for Wizard's Chess Battles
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

  // Heavy giant stone statue grinding across dungeon floor
  playStoneSlide() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const duration = 0.48;

    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.7;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(135, now);
    filter.frequency.linearRampToValueAtTime(215, now + duration * 0.55);
    filter.frequency.linearRampToValueAtTime(95, now + duration);
    filter.Q.value = 2.0;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.36, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);

    // Heavy stone thud when stopping
    const osc = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(90, now + duration - 0.05);
    osc.frequency.exponentialRampToValueAtTime(32, now + duration + 0.16);
    thudGain.gain.setValueAtTime(0.42, now + duration - 0.05);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + duration + 0.18);
    osc.connect(thudGain);
    thudGain.connect(this.ctx.destination);
    osc.start(now + duration - 0.05);
    osc.stop(now + duration + 0.19);
  }

  // First sword clash / parry sparks during combat duel!
  playSwordClash() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    [1120, 1680, 2340].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.42, now + 0.22);

      gain.gain.setValueAtTime(0.18 / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    });
  }

  // Devastating finishing blow: sword cleave + colossal stone statue explosion!
  playShatter() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;

    // 1. Heavy steel cleave
    const clang = this.ctx.createOscillator();
    const clang2 = this.ctx.createOscillator();
    const clangGain = this.ctx.createGain();
    clang.type = 'sawtooth';
    clang2.type = 'triangle';
    clang.frequency.setValueAtTime(860, now);
    clang.frequency.exponentialRampToValueAtTime(190, now + 0.26);
    clang2.frequency.setValueAtTime(1420, now);
    clang2.frequency.exponentialRampToValueAtTime(340, now + 0.2);

    clangGain.gain.setValueAtTime(0.42, now);
    clangGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    clang.connect(clangGain);
    clang2.connect(clangGain);
    clangGain.connect(this.ctx.destination);
    clang.start(now);
    clang2.start(now);
    clang.stop(now + 0.29);
    clang2.stop(now + 0.29);

    // 2. Sub-bass dungeon shockwave boom
    const boom = this.ctx.createOscillator();
    const boomGain = this.ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(165, now + 0.03);
    boom.frequency.exponentialRampToValueAtTime(24, now + 0.68);
    boomGain.gain.setValueAtTime(0.88, now + 0.03);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    boom.connect(boomGain);
    boomGain.connect(this.ctx.destination);
    boom.start(now + 0.03);
    boom.stop(now + 0.72);

    // 3. Exploding boulders & tumbling rubble
    const dur = 0.95;
    const bufSize = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      const env = Math.pow(1 - i / bufSize, 1.35);
      const crackle = Math.random() > 0.94 ? 2.5 : 0.7;
      data[i] = (Math.random() * 2 - 1) * env * crackle;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2100, now + 0.04);
    filter.frequency.exponentialRampToValueAtTime(240, now + dur);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.75, now + 0.04);
    nGain.gain.exponentialRampToValueAtTime(0.01, now + dur);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.ctx.destination);
    noise.start(now + 0.04);
  }

  playCheck(isMate = false) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = isMate ? [196, 233.08, 293.66, 392] : [293.66, 220];
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 850;

      const t = now + idx * (isMate ? 0.16 : 0.12);
      const len = isMate ? 0.7 : 0.34;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.04);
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
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.08);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }
}

export const soundFX = new SoundFX();
