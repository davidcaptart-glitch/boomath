// Efectos de sonido sintetizados: ningún archivo de audio.
export class Sound {
  constructor(mute) { this.mute = mute; }
  /** Los navegadores solo permiten sonar tras un toque o una tecla. */
  unlock() {
    if (!this.ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.out = this.ctx.createGain();
      this.out.gain.value = 0.35;
      this.out.connect(this.ctx.destination);
      const n = this.ctx.sampleRate * 0.6, b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuffer = b;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  tone(freq, dur, { type = 'square', to = freq, at = 0, vol = 0.3 } = {}) {
    const { ctx } = this, t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.out);
    o.start(t); o.stop(t + dur);
  }
  noise(dur, { freq = 900, vol = 0.6, at = 0 } = {}) {
    const { ctx } = this, t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.noiseBuffer;
    f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(60, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(this.out);
    s.start(t); s.stop(t + dur);
  }
  tune(notes, step = 0.09, opts) { notes.forEach((n, i) => this.tone(n, step * 1.8, { ...opts, at: i * step })); }

  play(event, d) {
    if (this.mute || this.ctx?.state !== 'running') return;
    switch (event) {
      case 'click': this.tone(520, 0.05, { vol: 0.12 }); break;
      case 'grab': this.tone(620, 0.09, { type: 'triangle', to: d.swap ? 480 : 990 }); break;
      case 'select': this.tone(700, 0.05, { type: 'triangle', to: 900, vol: 0.2 }); break;
      case 'angry': this.tone(150, 0.4, { type: 'sawtooth', to: 75, vol: 0.32 }); this.tone(230, 0.3, { type: 'sawtooth', to: 110, vol: 0.18, at: 0.06 }); break;
      case 'place': this.tone(180, 0.1, { to: 110 }); break;
      case 'throw': this.tone(300, 0.35, { type: 'triangle', to: 900 }); break;
      case 'denied': this.tone(150, 0.08, { vol: 0.15 }); break;
      case 'explode': this.noise(0.5); this.tone(120, 0.35, { type: 'sine', to: 40, vol: 0.6 }); break;
      case 'strike': this.noise(0.25, { freq: 500, vol: 0.4 }); break;
      case 'kill': if (d.combo > 1 || d.points >= 100) this.tune(d.combo > 1 ? [660, 880, 1100, 1480] : [660, 880, 1320], 0.06, { type: 'triangle' }); else this.tone(400, 0.2, { to: 900, vol: 0.2 }); break;
      case 'crack': this.tone(1500, 0.12, { type: 'triangle', to: 700 }); break;
      case 'kick': this.tone(140, 0.09, { type: 'sine', to: 260, vol: 0.5 }); break;
      case 'pickup': this.tune([784, 988, 1175], 0.05, { type: 'square', vol: 0.15 }); break;
      case 'shieldBreak': this.noise(0.2, { freq: 6000, vol: 0.3 }); this.tone(1200, 0.25, { type: 'triangle', to: 300 }); break;
      case 'stunned': this.tune([400, 300, 400, 300], 0.07, { type: 'triangle' }); break;
      case 'heartLost': this.tune([440, 330, 220], 0.12, { type: 'square', vol: 0.2 }); break;
      case 'hurry': this.tune([880, 660, 880, 660], 0.1, { vol: 0.18 }); break;
      case 'tick': this.tone(d === 1 ? 1400 : 1000, 0.12, { vol: 0.35 }); break;
      case 'bossHit': this.noise(0.5, { freq: 1400 }); this.tone(200, 0.4, { type: 'sawtooth', to: 70, vol: 0.25 }); break;
      case 'bossLaugh': case 'bossWins': for (let i = 0; i < 6; i++) this.tone(210 - i * 12, 0.13, { type: 'sawtooth', to: 130, at: 0.1 + i * 0.19, vol: 0.28 }); break;
      case 'bossDown': this.noise(0.6, { freq: 2000 }); this.tone(300, 1.2, { type: 'sawtooth', to: 40, vol: 0.3 }); break;
      case 'levelDone': this.tune(d?.boss ? [523, 659, 784, 1047, 784, 1047, 1319] : [523, 659, 784, 1047], 0.11, { type: 'square', vol: 0.18 }); break;
      case 'gameOver': this.tune([392, 349, 311, 262], 0.2, { type: 'triangle', vol: 0.35 }); break;
    }
  }
}
