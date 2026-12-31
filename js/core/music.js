// Música arcade original, compuesta y sintetizada aquí: ningún archivo de audio.
//
// Cada motivo son 16 pasos (un compás). Un dígito es un grado contado desde el acorde
// (0, 2 y 4 son sus notas), "-" alarga la nota anterior y "." es silencio.
const MODES = { mayor: [0, 2, 4, 5, 7, 9, 11], menor: [0, 2, 3, 5, 7, 8, 10], dorica: [0, 2, 3, 5, 7, 9, 10], mixolidia: [0, 2, 4, 5, 7, 9, 10] };

const BEATS = {
  marcha: ['x...x...x...x...', '....x.......x...', 'x.x.x.x.x.x.x.x.'],
  salto: ['x..x..x.x..x..x.', '....x.......x..x', '..x...x...x...x.'],
  carrera: ['x...x...x...x.x.', '....x.......x...', 'xxxxxxxxxxxxxxxx'],
  suave: ['x.......x.......', '........x.......', '..x...x...x...x.'],
};
const BASS = { octavas: '0.7.0.7.0.7.0.7.', saltarin: '0..0..4.0..0.47.', firme: '0-0.0-0.0-4.7-4.', largo: '0---..0.4---..4.' };

export const SONGS = {
  portada: { bpm: 112, root: 60, mode: 'mayor', chords: [0, 5, 3, 4, 0, 5, 1, 4], beat: 'suave', bass: 'largo', lead: ['4-..2.4.7---4-..', '2-..4.2.0---....', '7-6-4-..2-4-....'] },
  jefe: { bpm: 152, root: 57, mode: 'menor', chords: [0, 0, 5, 6, 0, 0, 3, 4], beat: 'carrera', bass: 'octavas', lead: ['0.0.2.0.4-2-0...', '7.7.4.7.6-4-2...', '4-4-2.2.0-0-2.4.'] },
  planetas: [
    { bpm: 132, root: 60, mode: 'mayor', chords: [0, 3, 4, 0, 5, 3, 4, 4], beat: 'marcha', bass: 'saltarin', lead: ['0.2.4-..7.4.2-..', '4.4.2.4.7---....', '2-4-7.6.4-2-....'] },
    { bpm: 126, root: 62, mode: 'mixolidia', chords: [0, 6, 3, 0, 0, 6, 3, 4], beat: 'salto', bass: 'firme', lead: ['4..2..0.2..4..7.', '7-6.4-..2.4.2-..', '0.0.2.4-..4.2.0.'] },
    { bpm: 120, root: 65, mode: 'mayor', chords: [0, 4, 5, 3, 0, 4, 3, 4], beat: 'marcha', bass: 'largo', lead: ['7-..4-..2.4.7-..', '9-7-4---2-4-....', '4.7.4.2.0---....'] },
    { bpm: 140, root: 57, mode: 'menor', chords: [0, 5, 6, 0, 3, 5, 6, 6], beat: 'carrera', bass: 'octavas', lead: ['0.2.4.2.7-4-2-..', '4..4..7.4..2..0.', '7.6.4.2.4---....'] },
    { bpm: 124, root: 62, mode: 'dorica', chords: [0, 3, 0, 3, 5, 6, 0, 4], beat: 'salto', bass: 'saltarin', lead: ['0..4..2.7---4...', '2.4.7.9.7-4-....', '4-2-0..2..4-....'] },
    { bpm: 136, root: 59, mode: 'dorica', chords: [0, 6, 5, 6, 0, 6, 3, 4], beat: 'carrera', bass: 'firme', lead: ['7.4.2.4.7.4.2.4.', '9--7--4-7---....', '4-..7-..9-7-4-..'] },
  ],
};
const LEAD_FORM = 'ABACABCB';
export const STEPS = 16 * 8 * 4; // cuatro vueltas de ocho compases

/** Tema de un planeta. Tras dar la vuelta a todos, vuelven en otra tonalidad (raíz entre 53 y 64). */
export function planetSong(bosses) {
  const base = SONGS.planetas[bosses % SONGS.planetas.length], lap = Math.floor(bosses / SONGS.planetas.length);
  return lap ? { ...base, root: 53 + ((base.root - 53 + lap * 5) % 12) } : base;
}

const note = (song, degree) => { const s = MODES[song.mode]; return song.root + s[((degree % 7) + 7) % 7] + 12 * Math.floor(degree / 7); };
const held = (motif, i) => { let n = 1; while (motif[i + n] === '-') n++; return n; };

/** Notas de un paso: [{ voice, midi, len }]. No toca el audio, para poder probarlo. */
export function notesAt(song, step) {
  const i = step % 16, bar = Math.floor(step / 16) % 8, lap = Math.floor(step / 128) % 4, chord = song.chords[bar], out = [];
  const bass = BASS[song.bass];
  if (bass[i] >= '0') out.push({ voice: 'bajo', midi: note(song, chord + Number(bass[i])) - 24, len: held(bass, i) });
  // En la tercera vuelta la melodía descansa y manda el arpegio.
  const motif = song.lead['ABC'.indexOf(LEAD_FORM[bar])];
  if (lap !== 2 && motif[i] >= '0') out.push({ voice: 'melodia', midi: note(song, chord + Number(motif[i])) + (lap === 3 && bar >= 4 ? 12 : 0), len: held(motif, i) });
  if (i % 2 === 0 || lap === 2) out.push({ voice: 'arpegio', midi: note(song, chord + [0, 2, 4, 7][(lap === 2 ? i : i / 2) % 4]), len: 1 });
  const [kick, snare, hat] = BEATS[song.beat];
  if (kick[i] === 'x') out.push({ voice: 'bombo' });
  if (snare[i] === 'x' || (bar === 7 && i >= 12)) out.push({ voice: 'caja' });
  if (hat[i] === 'x') out.push({ voice: 'plato' });
  return out;
}

export class Music {
  /** level: volumen de 0 a 10. */
  constructor(level = 5) { Object.assign(this, { level, on: true, ducked: false, rush: 1, key: null, song: null, step: 0, next: 0 }); }

  attach(ctx, destination = ctx.destination) {
    if (this.ctx) return;
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(destination);
    const n = Math.floor(ctx.sampleRate * 0.2), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.noise = b;
    this.applyVolume();
  }

  // El oído percibe el volumen de forma curva: así cada paso se nota parecido.
  get gain() { return this.on ? (this.level / 10) ** 1.6 * 0.62 * (this.ducked ? 0.35 : 1) : 0; }
  applyVolume() { if (this.ctx) this.out.gain.setTargetAtTime(this.gain, this.ctx.currentTime, 0.06); }
  set({ level = this.level, on = this.on, ducked = this.ducked }) {
    if (level === this.level && on === this.on && ducked === this.ducked) return;
    Object.assign(this, { level, on, ducked });
    this.applyVolume();
  }

  /** Cambia de tema; con la misma clave sigue sonando el actual. */
  play(key, song) {
    if (key === this.key) return;
    Object.assign(this, { key, song, step: 0, next: 0 });
  }

  /** Programa las notas de los próximos instantes. Se llama a menudo. */
  tick(ahead = 0.25) {
    const { ctx, song } = this;
    if (!ctx || !song || !this.gain || ctx.state === 'suspended') return;
    const now = ctx.currentTime;
    if (this.next < now) this.next = now + 0.05; // al empezar o tras una pausa larga
    while (this.next < now + ahead) {
      const dur = 60 / (song.bpm * this.rush) / 4;
      for (const n of notesAt(song, this.step)) this.voice(n, this.next, dur);
      this.next += dur;
      this.step = (this.step + 1) % STEPS;
    }
  }

  voice({ voice, midi, len }, t, step) {
    const hz = 440 * 2 ** ((midi - 69) / 12);
    if (voice === 'melodia') this.osc('square', hz, t, step * len * 0.92, 0.1);
    else if (voice === 'arpegio') this.osc('square', hz, t, step * 0.7, 0.032);
    else if (voice === 'bajo') this.osc('triangle', hz, t, step * len * 0.9, 0.26);
    else if (voice === 'bombo') this.osc('sine', 150, t, 0.13, 0.42, 45);
    else if (voice === 'caja') this.hiss(t, 0.11, 1800, 0.15);
    else this.hiss(t, 0.035, 7000, 0.05);
  }
  osc(type, hz, t, dur, vol, to) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(hz, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(vol * (to ? 0.01 : 0.45), t + dur);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.02);
    o.connect(g).connect(this.out);
    o.start(t); o.stop(t + dur + 0.03);
  }
  hiss(t, dur, freq, vol) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; f.type = 'highpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(this.out);
    s.start(t); s.stop(t + dur);
  }
}
