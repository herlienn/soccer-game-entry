// Sunset Strikers — sound, synthesized live with WebAudio.
// No audio files ship with the game; every sound is a few oscillators
// and a burst of noise, so the game stays silent files-wise and still
// whistles, thumps and roars.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, seconds, type, gainValue, when = 0) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime + when;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(gainValue, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + seconds + 0.02);
    } catch {
      // Sound is garnish: a failure here never stops the match.
    }
  }

  noise(seconds, gainValue, filterFreq) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * seconds);
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(gainValue, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
      src.connect(filter).connect(gain).connect(this.ctx.destination);
      src.start(t0);
    } catch {
      // Sound is garnish.
    }
  }

  kick() {
    this.tone(140, 0.09, 'sine', 0.25);
    this.noise(0.06, 0.12, 900);
  }

  pass() {
    this.tone(220, 0.06, 'triangle', 0.12);
  }

  whistle(times) {
    for (let i = 0; i < times; i++) {
      this.tone(2350, 0.22, 'square', 0.08, i * 0.28);
    }
  }

  cheer() {
    this.noise(1.8, 0.5, 700);
    this.tone(523, 0.5, 'sine', 0.05);
    this.tone(659, 0.5, 'sine', 0.05, 0.08);
  }

  post() {
    this.tone(1180, 0.18, 'square', 0.1);
    this.tone(880, 0.22, 'square', 0.08, 0.05);
  }
}
