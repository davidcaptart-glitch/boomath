import { POINTS } from '../config.js';

export class Score {
  constructor({ mixed = false } = {}) {
    Object.assign(this, { mixed, points: 0, streak: 0, bestStreak: 0, right: 0, wrong: 0, lastOp: null });
  }
  get multiplier() { return Math.min(POINTS.maxStreak, Math.max(1, this.streak)); }

  add(n) { this.points += n; return n; }

  correct({ op, seconds, typed }) {
    this.right++;
    this.streak++;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    let pts = POINTS.correct * this.multiplier * (typed ? POINTS.typedFactor : 1);
    pts += POINTS.speedMax * Math.max(0, 1 - seconds / POINTS.speedWindow);
    if (this.mixed && this.lastOp && this.lastOp !== op) pts += POINTS.opChange;
    this.lastOp = op;
    return this.add(Math.round(pts));
  }
  fail() { this.wrong++; this.streak = 0; }
  breakStreak() { this.streak = 0; }
}
