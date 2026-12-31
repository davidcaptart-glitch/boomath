import { POINTS } from '../config.js';

export class Score {
  constructor({ mixed = false, factor = 1 } = {}) {
    Object.assign(this, { mixed, factor, points: 0, streak: 0, bestStreak: 0, right: 0, wrong: 0, lastOp: null });
  }
  get multiplier() { return Math.min(POINTS.maxStreak, Math.max(1, this.streak)); }

  add(n) { this.points += n; return n; }

  /** Un acierto alarga la racha. Devuelve el bonus por cambiar de operación. */
  hit(op) {
    this.right++;
    this.streak++;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    const bonus = this.mixed && this.lastOp && this.lastOp !== op ? POINTS.opChange : 0;
    this.lastOp = op;
    return bonus;
  }

  /** Alienígena derrotado con su número. combo: cuántos lleva esta misma bomba. */
  alien({ op, angry, combo }) {
    const change = this.hit(op);
    const base = (POINTS.alien * this.multiplier + (angry ? POINTS.angry : 0) + (combo > 1 ? POINTS.multi : 0)) * this.factor;
    return this.add(Math.round(base + change));
  }

  /** Bomba correcta contra el jefe, con premio a la rapidez. */
  boss({ op, seconds }) {
    const change = this.hit(op);
    return this.add(Math.round(POINTS.bossHit * this.multiplier + POINTS.speedMax * Math.max(0, 1 - seconds / POINTS.speedWindow) + change));
  }

  fail() { this.wrong++; this.streak = 0; }
  breakStreak() { this.streak = 0; }
}
