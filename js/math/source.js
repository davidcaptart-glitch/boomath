import { makeQuestion, difficultyForLevel } from './operations.js';

/** Reparte preguntas de la selección del jugador. En entrenamiento se adapta a sus aciertos. */
export class QuestionSource {
  constructor({ ops, bandIndex, rng, adaptive = false }) {
    Object.assign(this, { ops, bandIndex, rng, adaptive });
    this.level = 1;
    this.bag = [];
    this.recent = []; // últimas preguntas, para no repetirlas
    this.skill = Object.fromEntries(ops.map((op) => [op, 0.1]));
  }

  difficulty(op) {
    return this.adaptive ? this.skill[op] : difficultyForLevel(this.level);
  }

  /** avoid: textos que ya están en pantalla. */
  next(avoid = []) {
    if (!this.bag.length) this.bag = this.rng.shuffle(this.ops);
    const op = this.bag.pop();
    let q;
    for (let i = 0; i < 25; i++) {
      q = makeQuestion(op, this.bandIndex, this.difficulty(op), this.rng);
      if (!avoid.includes(q.text) && !this.recent.includes(q.text)) break;
    }
    return this.remember(q);
  }

  remember(q) {
    this.recent.push(q.text);
    if (this.recent.length > 14) this.recent.shift();
    return q;
  }

  /** Busca otra operación con el mismo resultado, para permitir muertes múltiples. */
  sameAnswer(answer, avoid) {
    for (let i = 0; i < 60; i++) {
      const op = this.rng.pick(this.ops);
      const q = makeQuestion(op, this.bandIndex, this.difficulty(op), this.rng);
      if (q.answer === answer && !avoid.includes(q.text)) return this.remember(q);
    }
    return this.next(avoid);
  }

  report(op, ok, seconds) {
    if (!this.adaptive) return;
    const step = ok ? (seconds < 5 ? 0.06 : 0.02) : -0.1;
    this.skill[op] = Math.min(1, Math.max(0, this.skill[op] + step));
  }
}
