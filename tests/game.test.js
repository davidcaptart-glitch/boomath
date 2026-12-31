import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../js/core/rng.js';
import { Run } from '../js/game/run.js';
import { BossStage } from '../js/game/boss.js';
import { alienRoster } from '../js/game/level.js';
import { generateArena, WALL, FLOOR, BRICK, CHEST } from '../js/game/arena.js';

const STILL = { dx: 0, dy: 0 };
function make(age = 10, extra = {}) {
  const events = [];
  const run = new Run({ profile: { name: 'Test', age, ops: ['multi'] }, rng: makeRng(3), emit: (t, d) => events.push([t, d]), ...extra });
  run.events = events;
  run.stage.state = 'play';
  return run;
}
const run4 = (run, seconds, input = STILL) => { for (let i = 0; i < seconds * 60; i++) run.update(1 / 60, input); };
// Arena vacía con alienígenas quietos para probar explosiones.
function lab(age = 10, aliens = []) {
  const run = make(age), s = run.stage;
  s.arena.cells.fill(FLOOR); s.arena.hidden.clear();
  s.aliens = aliens.map(([x, y, answer, type = 'verde', hp = 1], id) => ({ id, type, x, y, from: { x, y }, to: { x, y }, dir: [1, 0], speed: 0, hp, stun: 0, scored: false, shieldT: 0, q: { op: 'multi', text: `${answer}`, answer, wrong: [1, 2, 3, 4], seen: 0 } }));
  s.player.invuln = 0;
  return run;
}

test('las arenas son conexas, con entrada libre y mejoras garantizadas', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const level = 1 + (seed % 30), portrait = seed % 2 === 0;
    const { arena, spawns } = generateArena({ level, portrait, rng: makeRng(seed), aliens: 8 });
    const d = arena.distances(arena.entry, { passBricks: true });
    arena.cells.forEach((c, i) => assert.ok(c === WALL || d[i] >= 0));
    assert.equal(spawns.length, 8);
    spawns.forEach((s) => { assert.equal(arena.get(s.x, s.y), FLOOR); assert.ok(d[arena.idx(s.x, s.y)] >= 7); });
    assert.equal(arena.get(1, arena.rows - 1), FLOOR);
    assert.equal(arena.get(0, arena.rows - 3), FLOOR);
    assert.ok(arena.hidden.size >= 3);
    for (const i of arena.hidden.keys()) assert.ok([BRICK, CHEST].includes(arena.cells[i]));
  }
});

test('cada tipo de alienígena debuta en su nivel', () => {
  for (const [level, type] of [[1, 'verde'], [2, 'rojo'], [4, 'amarillo'], [6, 'azul'], [8, 'morado'], [11, 'naranja']])
    assert.ok(alienRoster(level, 3, makeRng(1)).includes(type));
  assert.ok(alienRoster(1, 50, makeRng(1)).every((t) => t === 'verde'));
});

test('la bomba cargada derrota a todos los que comparten resultado y respeta al resto', () => {
  const run = lab(10, [[4, 4, 24], [6, 4, 24], [5, 3, 30]]), s = run.stage;
  s.player.x = 5; s.player.y = 4;
  s.aim(s.aliens[0]); s.answer(24);
  assert.equal(s.player.loaded.value, 24);
  assert.ok(s.placeBomb());
  s.player.x = 0; s.player.y = 8;
  run4(run, 3.2);
  assert.equal(s.aliens.length, 1);
  assert.equal(s.aliens[0].q.answer, 30);
  assert.ok(run.events.some(([t]) => t === 'numberShield'));
  assert.equal(run.events.filter(([t]) => t === 'kill').at(-1)[1].combo, 2);
});

test('la bomba sin cargar aturde; el morado aguanta dos y cambia de operación', () => {
  const run = lab(10, [[4, 4, 24, 'morado', 2]]), s = run.stage, a = s.aliens[0];
  s.player.x = 5; s.player.y = 4;
  s.placeBomb(); s.player.x = 0; s.player.y = 8;
  run4(run, 2.8);
  assert.ok(a.stun > 0 && a.hp === 2);
  const old = a.q;
  s.blastAlien(a, { value: 24, kills: 0 });
  assert.equal(a.hp, 1); assert.notEqual(a.q, old);
});

test('fallar cambia la operación, rompe la racha y no carga bomba', () => {
  const run = lab(10, [[4, 4, 24]]), s = run.stage, a = s.aliens[0];
  run.score.streak = 4;
  s.aim(a); s.answer(23);
  assert.equal(run.score.streak, 0); assert.equal(s.player.loaded, null); assert.notEqual(a.q.text, '24');
});

test('repetir la misma operación no vuelve a puntuar', () => {
  const run = lab(10, [[4, 4, 24]]), s = run.stage;
  s.aim(s.aliens[0]); s.answer(24);
  const p = run.score.points;
  s.aim(s.aliens[0]); s.answer(24);
  assert.equal(run.score.points, p);
});

test('9+ pierde corazón y reaparece en la entrada; los derrotados siguen derrotados', () => {
  const run = lab(10, [[5, 4, 24]]), s = run.stage;
  s.player.x = 5; s.player.y = 4;
  run4(run, 0.1);
  assert.equal(run.hearts, 2); assert.equal(s.state, 'dying');
  run4(run, 1.3);
  assert.deepEqual([s.player.x, s.player.y], [0, s.arena.rows - 1]);
  assert.equal(s.aliens.length, 1); assert.ok(s.player.invuln > 0);
});

test('5-8 se aturde y al tercer aturdimiento pierde corazón', () => {
  const run = lab(6, [[8, 0, 24]]), s = run.stage;
  for (const [i, hearts] of [[1, 3], [2, 3], [3, 2]]) { s.player.invuln = 0; s.hurt('toque'); assert.equal(run.hearts, hearts, `golpe ${i}`); }
});

test('el escudo absorbe un golpe y el repetido da puntos', () => {
  const run = lab(10, [[8, 0, 24]]), s = run.stage;
  s.collect({ type: 'escudo' }); const p = run.score.points;
  s.collect({ type: 'escudo' }); assert.equal(run.score.points - p, 175);
  s.hurt('toque');
  assert.equal(run.hearts, 3); assert.equal(run.stats.shield, false); assert.ok(s.player.invuln > 0);
});

test('vida extra por nivel hasta 5 y luego 500 puntos', () => {
  const run = make();
  run.completeLevel({ seconds: 0 }); run.completeLevel({ seconds: 0 });
  assert.equal(run.hearts, 5);
  const p = run.score.points; run.completeLevel({ seconds: 7 });
  assert.equal(run.hearts, 5); assert.equal(run.score.points - p, 500 + 70 + 500);
});

test('guante: la bomba empujada se desliza hasta chocar', () => {
  const run = lab(10, [[8, 0, 24]]), s = run.stage;
  s.player.x = 5; s.player.y = 4; s.placeBomb(); s.player.x = 4;
  run.stats.glove = true;
  run4(run, 1.6, { dx: 1, dy: 0 });
  assert.equal(s.bombs[0].x, s.arena.cols - 1);
});

test('el jugador nunca atraviesa muros ni bloques', () => {
  const rng = makeRng(9);
  for (let seed = 0; seed < 20; seed++) {
    const run = make(10, { rng: makeRng(seed) }), s = run.stage;
    s.aliens.forEach((a) => { a.speed = 0; });
    for (let i = 0; i < 60; i++) {
      const [dx, dy] = rng.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
      for (let k = 0; k < rng.int(3, 30); k++) {
        run.update(1 / 60, { dx, dy });
        for (const x of [Math.floor(s.player.x + 0.02), Math.ceil(s.player.x - 0.02)]) for (const y of [Math.floor(s.player.y + 0.02), Math.ceil(s.player.y - 0.02)])
          assert.equal(s.arena.get(x, y), FLOOR);
      }
    }
  }
});

test('niveles largos: los alienígenas nunca pisan muros', () => {
  for (const level of [6, 11, 17]) {
    const run = make(); run.level = level - 1; run.nextLevel();
    const s = run.stage; s.state = 'play'; s.player.invuln = 1e9;
    for (let i = 0; i < 60 * 40; i++) {
      run.update(1 / 60, STILL);
      if (i % 200 === 0) s.placeBomb();
      for (const a of s.aliens) assert.notEqual(s.arena.get(Math.round(a.x), Math.round(a.y)), WALL);
    }
  }
});

function boss(n = 1) {
  const run = make(); run.level = n * 5 - 1; run.nextLevel();
  assert.ok(run.stage instanceof BossStage);
  run.stage.state = 'play'; run.stage.player.invuln = 1e9;
  return run;
}
test('jefe: 5 bombas con una correcta, 3 vidas el primero y 4 el segundo', () => {
  assert.equal(boss(1).stage.maxHp, 3); assert.equal(boss(2).stage.maxHp, 4);
  const s = boss().stage;
  assert.equal(new Set(s.q.options).size, 5);
  assert.equal(s.q.options.filter((v) => v === s.q.answer).length, 1);
});
test('jefe: acertar quita vida, fallar provoca la burla y el tiempo sigue', () => {
  const run = boss(), s = run.stage;
  s.throwBomb(s.q.options.findIndex((v) => v !== s.q.answer));
  run4(run, 0.7); assert.equal(s.state, 'laugh'); assert.equal(s.hp, 3);
  const t = s.time; run4(run, 1); assert.ok(s.time < t - 0.9);
  run4(run, 1.2);
  for (let i = 0; i < 3; i++) { s.throwBomb(s.q.options.indexOf(s.q.answer)); run4(run, 0.7); }
  run4(run, 2.2);
  assert.equal(run.bossesBeaten, 1);
  const done = run.events.find(([t]) => t === 'levelDone')[1];
  assert.equal(done.parts.boss, 2000);
});
test('jefe: si se acaba el tiempo hay game over aunque queden vidas y escudo', () => {
  const run = boss(); run.stats.shield = true;
  run4(run, 34);
  assert.equal(run.over, 'tiempo'); assert.equal(run.hearts, 3);
});

test('con bomba cargada te persiguen los que no tienen el resultado', () => {
  const run = lab(10, [[8, 0, 24], [8, 2, 30]]), s = run.stage;
  s.player.loaded = { value: 24 };
  assert.equal(s.chaseChance(s.aliens[0]), 0);
  assert.ok(s.chaseChance(s.aliens[1]) > 0.6);
  s.player.invuln = 1e9; s.aliens[1].speed = 2;
  run4(run, 25);
  assert.ok(Math.hypot(s.aliens[1].x - s.player.x, s.aliens[1].y - s.player.y) < 2);
});
test('cada partida trae preguntas distintas y no se repiten seguidas', () => {
  const texts = (seed) => { const r = new Run({ profile: { name: 'T', age: 10, ops: ['multi', 'suma', 'divi'] }, rng: makeRng(seed) }); return Array.from({ length: 12 }, () => r.source.next().text); };
  const a = texts(1), b = texts(2);
  assert.notDeepEqual(a, b);
  assert.equal(new Set(a).size, 12);
});
