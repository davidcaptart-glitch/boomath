import test from 'node:test';
import assert from 'node:assert/strict';
import { Music, SONGS, STEPS, notesAt, planetSong } from '../js/core/music.js';

const all = { portada: SONGS.portada, jefe: SONGS.jefe, ...Object.fromEntries(Array.from({ length: 90 }, (_, i) => [`planeta ${i}`, planetSong(i)])) };
test('cada tema es largo, con notas válidas y sin compases vacíos', () => {
  for (const [name, song] of Object.entries(all)) {
    assert.equal(song.chords.length, 8);
    for (const m of song.lead) assert.equal(m.length, 16, `${name} ${m}`);
    assert.ok((STEPS * 60) / song.bpm / 4 > 45, name);
    for (let s = 0; s < STEPS; s++) for (const n of notesAt(song, s)) if (n.midi !== undefined) {
      const [lo, hi] = { bajo: [28, 64], melodia: [52, 103], arpegio: [52, 92] }[n.voice];
      assert.ok(Number.isInteger(n.midi) && n.midi >= lo && n.midi <= hi, `${name} ${n.voice} ${n.midi}`);
    }
  }
});
test('en los tiempos fuertes la melodía coincide con el acorde', () => {
  for (const [name, song] of Object.entries(all)) for (const m of song.lead) if (m[0] !== '.') assert.ok([0, 2, 4, 7, 9].includes(Number(m[0])), `${name} ${m}`);
});
test('el volumen sube paso a paso, se silencia y baja en pausa', () => {
  const m = new Music(0), g = [];
  for (let level = 0; level <= 10; level++) { m.set({ level }); g.push(m.gain); }
  assert.equal(g[0], 0); assert.ok(g.every((v, i) => !i || v > g[i - 1]));
  m.set({ ducked: true }); assert.ok(m.gain < g[10] && m.gain > 0);
  m.set({ on: false }); assert.equal(m.gain, 0);
});
