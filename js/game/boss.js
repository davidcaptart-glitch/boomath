// Duelo contra el jefe: esquivar abajo y lanzar la bomba con el resultado correcto.
import { BOSS, ENDLESS, PLAYER, endless } from '../config.js';
import { makeOptions } from '../math/operations.js';

export const TAUNTS = [
  '¿Eso es sumar? ¡JA, JA, JA!', '¡Mi abuela marciana calcula mejor!', '¡Ni con los dedos, astronauta!',
  '¡Ese número me hace cosquillas!', '¡Uy, casi! Mentira, ni de lejos.', '¡Tráeme una calculadora, por piedad!',
  '¡Fallaste! ¡Y yo tan guapo!', '¡Esa bomba era de adorno!',
];

export class BossStage {
  kind = 'boss';

  constructor(run, number) {
    Object.assign(this, { run, number, state: 'ready', stateT: 1.2, clock: 0 });
    this.hp = this.maxHp = Math.min(BOSS.maxHp, BOSS.firstHp + number - 1);
    this.time = Math.round((BOSS.time + BOSS.timePerBoss * (this.hp - BOSS.firstHp)) * (1 - ENDLESS.bossTime * endless(run.level)) * (run.band.gentle ? 1.4 : 1) * run.difficulty.boss);
    this.timeCap = this.time + BOSS.capExtra;
    this.player = { x: (BOSS.lanes - 1) / 2, y: 0, dir: [0, -1], moving: false, invuln: 1.5, stun: 0 };
    this.attacks = [];
    this.nextAttack = 2;
    this.shot = null;
    this.anger = 0;
    this.taunt = null;
    this.lastTick = null;
    this.ask();
  }

  get emit() { return this.run.emit; }

  ask() {
    const q = this.run.source.next(this.q ? [this.q.text] : []);
    this.q = { ...q, seen: 0, options: makeOptions(q, BOSS.bombs, this.run.rng, this.run.difficulty.spread) };
  }

  get canThrow() { return this.state === 'play' && !this.shot && this.player.stun <= 0; }

  throwBomb(i) {
    if (!this.canThrow || this.q.options[i] === undefined) return;
    const value = this.q.options[i], ok = value === this.q.answer;
    this.shot = { value, ok, t: 0, x: this.player.x, seen: this.q.seen };
    this.emit('throw', this.shot);
  }

  update(real, input) {
    this.clock += real;
    if (this.state === 'ready') { if ((this.stateT -= real) <= 0) this.state = 'play'; return; }
    if (this.state === 'win') {
      if ((this.stateT -= real) <= 0) { this.state = 'done'; this.run.completeLevel({ seconds: Math.ceil(this.time), boss: this.number }); }
      return;
    }
    if (this.state === 'dying') { if ((this.stateT -= real) <= 0) { this.state = 'done'; this.run.finish(this.reason); } return; }
    if (this.state === 'done') return;

    this.anger = Math.max(0, this.anger - real);
    this.time -= real;
    const s = Math.ceil(this.time);
    if (s <= BOSS.warning && s > 0 && s !== this.lastTick) this.emit('tick', s);
    this.lastTick = s;
    if (this.time <= 0) {
      if (this.shot?.ok) this.time = 0.01; // la bomba correcta ya iba en el aire
      else { this.time = 0; this.end('tiempo'); return; }
    }

    this.movePlayer(real, input);
    if (this.state === 'laugh') { if ((this.stateT -= real) <= 0) { this.state = 'play'; this.taunt = null; this.nextAttack = 1; } return; }
    if (!this.shot) this.q.seen += real;
    this.updateShot(real);
    if (this.state === 'play') this.updateAttacks(real);
  }

  movePlayer(real, input) {
    const p = this.player;
    p.invuln = Math.max(0, p.invuln - real);
    p.stun = Math.max(0, p.stun - real);
    const dx = p.stun > 0 ? 0 : input.dx;
    p.moving = dx !== 0;
    if (dx) p.dir = [dx, 0];
    p.x = Math.min(BOSS.lanes - 1, Math.max(0, p.x + dx * (BOSS.playerSpeed + PLAYER.bootSpeed * this.run.stats.boots) * real));
  }

  updateShot(real) {
    const shot = this.shot;
    if (!shot || (shot.t += real / 0.55) < 1) return;
    this.shot = null;
    const { score, source } = this.run, q = this.q;
    source.report(q.op, shot.ok, shot.seen);
    if (shot.ok) {
      const points = score.boss({ op: q.op, seconds: shot.seen });
      this.hp--;
      this.time = Math.min(this.timeCap, this.time + BOSS.bonus);
      this.anger = 1.2;
      this.emit('bossHit', { q, points, hp: this.hp });
      if (this.hp <= 0) { this.state = 'win'; this.stateT = 2; this.attacks = []; this.emit('bossDown', this); return; }
    } else {
      score.fail();
      this.state = 'laugh';
      this.stateT = 1.9;
      this.attacks = [];
      this.taunt = this.run.rng.pick(TAUNTS.filter((t) => t !== this.lastTaunt));
      this.lastTaunt = this.taunt;
      this.emit('bossLaugh', { q });
    }
    this.ask();
  }

  // Los ataques avisan pintando los carriles antes de golpear.
  updateAttacks(real) {
    for (const a of this.attacks) {
      a.t += real;
      if (a.t >= a.warn && !a.fired) { a.fired = true; this.emit('strike', a); }
      if (a.fired && a.t < a.warn + a.hit && a.lanes.some((l) => Math.abs(l - this.player.x) < 0.68)) this.hurt();
    }
    this.attacks = this.attacks.filter((a) => a.t < a.warn + a.hit);
    if ((this.nextAttack -= real) > 0) return;
    const { rng, band } = this.run, n = this.number, all = [...Array(BOSS.lanes).keys()];
    const warn = ((band.gentle ? 1.7 : 1.25) - Math.min(0.35, n * 0.05)) * Math.sqrt(this.run.difficulty.boss);
    const me = Math.round(this.player.x);
    const kind = rng.pick(['meteoro', 'meteoro', ...(n >= 2 ? ['doble', 'pared'] : []), ...(n >= 3 ? ['alternos', 'pared'] : [])]);
    const push = (lanes, extra = 0) => this.attacks.push({ kind, lanes, warn: warn + extra, hit: 0.35, t: 0, fired: false });
    if (kind === 'meteoro') push([me]);
    if (kind === 'doble') push([me, Math.min(BOSS.lanes - 1, Math.max(0, me + rng.pick([-2, -1, 1, 2])))]);
    if (kind === 'pared') {
      const gap = Math.min(BOSS.lanes - 2, Math.max(1, me + rng.int(-3, 3)));
      push(all.filter((l) => Math.abs(l - gap) > 1), 0.4);
    }
    if (kind === 'alternos') { const odd = rng.int(0, 1); push(all.filter((l) => l % 2 === odd)); push(all.filter((l) => l % 2 !== odd), 0.9); }
    this.emit('telegraph');
    this.nextAttack = (Math.max(1.3, 2.7 - n * 0.2) + (band.gentle ? 0.8 : 0)) * this.run.difficulty.boss * (0.8 + rng.next() * 0.4);
  }

  hurt() {
    if (this.player.invuln > 0) return;
    if (this.run.takeHit(this.player, 'jefe') === 'over') this.end('vidas');
  }

  end(reason) {
    this.reason = reason;
    this.state = 'dying';
    this.stateT = 1.6;
    this.attacks = [];
    this.shot = null;
    this.emit('bossWins', { reason });
  }
}
