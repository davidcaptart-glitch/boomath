import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../js/core/rng.js';
import { Run } from '../js/game/run.js';
import { BossStage } from '../js/game/boss.js';
import { alienRoster, monsterCount } from '../js/game/level.js';
import { DIFFICULTIES } from '../js/config.js';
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
function lab(age = 10, aliens = [], extra) {
  const run = make(age, extra), s = run.stage;
  s.arena.cells.fill(FLOOR); s.arena.hidden.clear();
  s.aliens = aliens.map(([x, y, answer, type = 'verde', hp = 1], id) => ({ id, type, x, y, from: { x, y }, to: { x, y }, dir: [1, 0], speed: 0, hp, stun: 0, shieldT: 0, angry: 0, q: answer === null ? null : { op: 'multi', text: `${answer}`, answer, wrong: [1, 2, 3, 4], seen: 0 } }));
  s.player.invuln = 0;
  s.numbers.tiles = [];
  return run;
}

test('las arenas son conexas, con entrada libre y mejoras garantizadas', () => {
  for (let seed = 1; seed <= 600; seed++) {
    const level = 1 + (seed % 30), portrait = seed % 2 === 0;
    const { arena, spawns } = generateArena({ level, portrait, rng: makeRng(seed), aliens: () => 8 });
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

const hold = (s, ...nums) => { s.player.nums = nums; s.player.sel = 0; };
const boom = (run, x, y, seconds = 3) => { const p = run.stage.player; p.x = x; p.y = y; assert.ok(run.stage.placeBomb()); p.x = 0; p.y = 8; p.invuln = 1e9; run4(run, seconds); };
const profile = (difficulty, age = 10) => ({ profile: { name: 'T', age, difficulty, ops: ['multi'] } });

test('con su número caen él y los que coinciden, caen los sin operación y se cabrea el resto', () => {
  const run = lab(10, [[4, 4, 24], [6, 4, 24], [5, 3, 30], [5, 5, null, 'baba']]), s = run.stage;
  hold(s, 24);
  boom(run, 5, 4, 2.6);
  assert.deepEqual(s.aliens.map((a) => a.q.answer), [30]);
  assert.ok(s.aliens[0].angry > 0);
  assert.deepEqual(s.player.nums, []);
  assert.equal(run.score.streak, 2); // acertó a alguien: la racha sigue
  assert.equal(run.score.points, 100 + (200 + 100) + 25);
});
test('número equivocado: nadie con operación cae, cabreo según dificultad y racha rota', () => {
  for (const [d, seconds] of [['facil', 4], ['medio', 6], ['dificil', 8]]) {
    const run = lab(10, [[4, 4, 24]], profile(d)), s = run.stage, a = s.aliens[0];
    run.score.streak = 4;
    s.blastAlien(a, { value: 23, missed: 0, right: 0, kills: 0 });
    assert.equal(a.angry, seconds); assert.equal(s.chaseChance(a), 1);
    run4(run, seconds + 0.1);
    assert.equal(a.angry, 0); assert.equal(s.chaseChance(a), 0);
  }
  const run = lab(10, [[4, 4, 24]]), s = run.stage;
  run.score.streak = 4; hold(s, 23); boom(run, 5, 4);
  assert.equal(s.aliens.length, 1); assert.equal(run.score.streak, 0); assert.equal(run.score.wrong, 1);
});
test('cabreado va a por el jugador, cae con su número y da más', () => {
  const run = lab(10, [[8, 0, 24]]), s = run.stage, a = s.aliens[0];
  s.player.invuln = 1e9; a.speed = 1.2; a.angry = 60;
  run4(run, 12);
  assert.ok(Math.hypot(a.x - s.player.x, a.y - s.player.y) < 1.5);
  s.blastAlien(a, { value: 24, missed: 0, right: 0, kills: 0 });
  assert.equal(run.score.points, 150); assert.equal(s.aliens.length, 0);
});
test('la bomba sin número aturde con operación, mata sin operación y el morado aguanta dos', () => {
  const run = lab(10, [[4, 4, 24, 'morado', 2], [6, 4, null, 'baba']]), s = run.stage, a = s.aliens[0];
  boom(run, 5, 4, 2.8);
  assert.equal(s.aliens.length, 1);
  assert.ok(a.stun > 0 && a.hp === 2 && a.angry === 0);
  assert.equal(run.score.points, 25);
  const old = a.q;
  s.blastAlien(a, { value: 24, missed: 0, right: 0, kills: 0 });
  assert.equal(a.hp, 1); assert.notEqual(a.q, old);
  assert.ok(s.numbers.inPlay.includes(a.q.answer));
});
test('inventario: 1 número hasta los 8 años y 3 desde los 9; lleno, pararse intercambia', () => {
  for (const [age, max] of [[6, 1], [8, 1], [9, 3], [16, 3]]) {
    const run = lab(age, [[8, 0, 24]]), s = run.stage, p = s.player;
    p.invuln = 1e9;
    for (let i = 0; i < 4; i++) { s.numbers.tiles = [{ x: 4, y: 4, value: 50 + i, age: 0 }]; p.x = 4; p.y = 4; run4(run, 0.1); p.x = 6; run4(run, 0.1); }
    assert.equal(p.nums.length, max); assert.equal(s.loaded, 50);
    s.numbers.tiles = [{ x: 4, y: 4, value: 99, age: 0 }]; p.x = 4; run4(run, 1);
    assert.equal(s.loaded, 99); assert.equal(s.numbers.at(4, 4).value, 50);
    s.select(p.sel); assert.equal(s.loaded, null);
    s.select(0); assert.equal(s.loaded, p.nums[0]);
  }
});
test('el resultado de cada alienígena vivo está siempre en juego y en una casilla libre', () => {
  for (let seed = 0; seed < 60; seed++) for (const d of ['facil', 'medio', 'dificil']) {
    const run = make(seed % 2 ? 7 : 12, { ...profile(d, seed % 2 ? 7 : 12), rng: makeRng(seed) });
    run.level = [0, 3, 7, 18][seed % 4]; run.nextLevel();
    const s = run.stage; s.state = 'play'; s.player.invuln = 1e9;
    const check = () => { for (const a of s.aliens) if (a.q) assert.ok(s.numbers.inPlay.includes(a.q.answer)); for (const t of s.numbers.tiles) assert.equal(s.arena.get(t.x, t.y), FLOOR); assert.equal(new Set(s.numbers.tiles.map((t) => `${t.x},${t.y}`)).size, s.numbers.tiles.length); };
    check();
    s.numbers.tiles.splice(0, 3); run4(run, 0.6); check();
  }
});
test('mitad con operación, mitad sin; más por nivel y dificultad, con tope', () => {
  for (const [d, diff] of Object.entries(DIFFICULTIES)) {
    let last = 0;
    for (let level = 1; level <= 200; level++) {
      const n = monsterCount(level, diff, 99);
      assert.ok(n % 2 === 0 && n >= last && n <= 12); last = n;
      if (level % 5) { const r = make(10, profile(d)); r.level = level - 1; r.nextLevel(); const q = r.stage.aliens.filter((a) => a.q).length; assert.equal(q * 2, r.stage.aliens.length); }
    }
    assert.equal(last, d === 'facil' ? 10 : 12);
  }
  const at = (d) => monsterCount(12, DIFFICULTIES[d], 99);
  assert.ok(at('facil') < at('medio') && at('medio') < at('dificil'));
});
test('en difícil cada alienígena vale ×1,5', () => {
  const run = lab(10, [[4, 4, 24]], profile('dificil')), s = run.stage;
  s.blastAlien(s.aliens[0], { value: 24, missed: 0, right: 0, kills: 0 });
  assert.equal(run.score.points, 150);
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

test('cada partida trae preguntas distintas y no se repiten seguidas', () => {
  const texts = (seed) => { const r = new Run({ profile: { name: 'T', age: 10, ops: ['multi', 'suma', 'divi'] }, rng: makeRng(seed) }); return Array.from({ length: 12 }, () => r.source.next().text); };
  const a = texts(1), b = texts(2);
  assert.notDeepEqual(a, b);
  assert.equal(new Set(a).size, 12);
});
test('niveles infinitos: siempre hay otro nivel, jugable y con las respuestas en juego', () => {
  let speed = 0, time = Infinity;
  for (const level of [26, 51, 101, 251, 501, 1001, 9999, 100001]) for (const age of [5, 8, 10, 16]) for (const difficulty of ['facil', 'dificil']) for (const portrait of [false, true]) {
    const run = new Run({ profile: { name: 'T', age, difficulty, ops: ['suma'] }, rng: makeRng(level + age), portrait: () => portrait });
    run.level = level - 1; run.nextLevel();
    const s = run.stage; s.state = 'play'; s.player.invuln = 1e9;
    const playerSpeed = 3.3;
    for (const a of s.aliens) { assert.ok(a.speed < playerSpeed, `${a.type} ${a.speed}`); if (a.q) assert.ok(s.numbers.inPlay.includes(a.q.answer)); }
    assert.ok(s.aliens.length >= 6 && s.aliens.length <= 14 && s.time > 100);
    run4(run, 1);
    run.completeLevel({ seconds: 1 }); run.nextLevel();
    assert.equal(run.level, level + 1);
  }
  for (const level of [30, 60, 120, 240, 480]) { // siempre algo más difícil
    const s = make(10, { rng: makeRng(1) }); s.level = level; s.nextLevel();
    const each = s.stage.timeMax / s.stage.aliens.length; // más monstruos traen más tiempo, pero menos por cabeza
    assert.ok(each < time); time = each;
    const red = s.stage.chaseChance({ type: 'verde', angry: 0, q: {} }); assert.ok(red > speed && red < 0.2); speed = red;
  }
});
test('el jefe gana una vida cada vez hasta 12 y siempre deja tiempo por acierto', () => {
  for (const n of [1, 2, 5, 10, 11, 40, 200, 2000]) {
    const s = boss(n).stage;
    assert.equal(s.maxHp, Math.min(12, n + 2));
    assert.ok(s.time / s.maxHp > 4, `${s.time}/${s.maxHp}`);
  }
});
