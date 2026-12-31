import test from 'node:test';
import assert from 'node:assert/strict';
import { LocalRanking, boardKey } from '../js/storage/ranking.js';
import { suggestDifficulty } from '../js/storage/profile.js';
import { checkName } from '../js/storage/nickname.js';

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };

test('el ranking persiste, se separa por tablero y guarda la mejor marca', async () => {
  const s = memory(), a = new LocalRanking(s), k = boardKey('9-10', 'medio', ['multi']), mix = boardKey('9-10', 'medio', ['multi', 'suma']);
  assert.notEqual(k, mix);
  assert.notEqual(k, boardKey('9-10', 'dificil', ['multi']));
  await a.save(k, { name: 'Luna', points: 500, level: 2 });
  await a.save(k, { name: 'Leo', points: 900, level: 3 });
  assert.equal((await a.save(k, { name: 'luna', points: 300, level: 1 })).improved, false);
  await a.save(mix, { name: 'Leo', points: 10, level: 1 });
  const b = new LocalRanking(s); // como al reabrir el navegador
  assert.deepEqual((await b.list(k)).map((r) => [r.name, r.points]), [['Leo', 900], ['Luna', 500]]);
  assert.equal((await b.list(mix)).length, 1);
  assert.equal((await b.list(boardKey('5-6', 'medio', ['multi']))).length, 0);
});
test('posición, rival superior y puntos que faltan', async () => {
  const r = new LocalRanking(memory());
  for (const [name, points] of [['A', 900], ['B', 700], ['C', 300]]) await r.save('x', { name, points });
  const s = await r.standing('x', 'Yo', 500);
  assert.deepEqual([s.position, s.rival.name, s.gap], [3, 'B', 201]);
  assert.equal((await r.standing('x', 'Yo', 5000)).rival, null);
});
test('datos corruptos no rompen el ranking', async () => {
  const s = memory(); s.setItem('boomath.ranking.v2', '{roto');
  assert.deepEqual(await new LocalRanking(s).list('x'), []);
});
test('apodos: sin apellidos ni palabras feas, sin falsos positivos', () => {
  for (const n of ['Luna', 'Íker_7', 'Computadora', 'Begoña', 'Sofia2015', 'Cosmo']) assert.ok(checkName(n).ok, n);
  for (const n of ['', 'Ana García', 'puta', 'PuT4', 'p_u_t_a', 'puuuta', 'm1erda99', 'coño', '<b>x</b>', 'nombredemasiadolargo']) assert.ok(!checkName(n).ok, n);
});

test('sugerencia de dificultad según la partida anterior', () => {
  const s = (difficulty, level, band = '9-10') => suggestDifficulty({ difficulty, level, band }, '9-10');
  assert.deepEqual([s('medio', 5), s('medio', 4), s('medio', 2), s('facil', 1), s('dificil', 9)], ['dificil', 'medio', 'facil', 'facil', 'dificil']);
  assert.equal(suggestDifficulty(null, '9-10'), 'medio');
  assert.equal(s('facil', 9, '5-6'), 'medio');
});
