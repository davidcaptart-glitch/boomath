// Una partida completa: niveles, vidas, mejoras y puntuación acumulada.
import { BANDS, bandForAge, BOSS, DAMAGE, DIFFICULTIES, LIVES, PLAYER, POINTS } from '../config.js';
import { makeRng } from '../core/rng.js';
import { QuestionSource } from '../math/source.js';
import { Score } from './score.js';
import { ArenaLevel } from './level.js';
import { BossStage } from './boss.js';

export class Run {
  constructor({ profile, training = false, emit = () => {}, portrait = () => false, rng = makeRng() }) {
    Object.assign(this, { profile, training, emit, portrait, rng });
    this.band = bandForAge(profile.age);
    this.bandIndex = BANDS.indexOf(this.band);
    this.difficulty = DIFFICULTIES[profile.difficulty] || DIFFICULTIES.medio;
    this.source = new QuestionSource({ ops: profile.ops, bandIndex: this.bandIndex, rng, adaptive: training });
    this.score = new Score({ mixed: profile.ops.length > 1, factor: this.difficulty.points });
    this.hearts = LIVES.start;
    this.stats = { ...PLAYER.base, shield: false, glove: false, detonator: false };
    this.level = 0;
    this.bossesBeaten = 0;
    this.over = null;
    this.nextLevel();
  }

  get isBossLevel() { return this.level % BOSS.every === 0; }

  nextLevel() {
    this.level++;
    this.stuns = 0;
    this.source.level = this.level;
    this.stage = this.isBossLevel ? new BossStage(this, this.level / BOSS.every) : new ArenaLevel(this, { portrait: this.portrait() });
  }

  update(dt, input) { if (!this.over) this.stage.update(dt, input); }

  gainHeart() {
    if (this.hearts >= LIVES.max) return false;
    this.hearts++;
    return true;
  }

  /** Aplica un golpe según la edad. Devuelve 'shield', 'stun', 'heart' u 'over'. */
  takeHit(player, cause) {
    if (this.stats.shield) {
      this.stats.shield = false;
      player.invuln = PLAYER.invulnerable;
      this.emit('shieldBreak', player);
      return 'shield';
    }
    this.score.breakStreak();
    if (this.band.gentle && ++this.stuns < DAMAGE.stunsPerHeart) {
      player.stun = DAMAGE.stun;
      player.invuln = DAMAGE.stun + PLAYER.invulnerable;
      this.emit('stunned', { ...player, left: DAMAGE.stunsPerHeart - this.stuns });
      return 'stun';
    }
    this.stuns = 0;
    this.hearts--;
    player.invuln = PLAYER.invulnerable;
    const s = this.stats;
    for (const k of ['bombs', 'range', 'boots']) s[k] = Math.max(PLAYER.base[k], s[k] - 1);
    s.detonator = false;
    this.emit('heartLost', { ...player, cause });
    return this.hearts > 0 ? 'heart' : 'over';
  }

  completeLevel({ seconds, boss = 0 }) {
    const parts = { level: POINTS.level, time: seconds * POINTS.perSecond, boss: boss ? POINTS.bossBase + POINTS.bossStep * (boss - 1) : 0, life: 0 };
    if (boss) this.bossesBeaten++;
    const lifeUp = this.gainHeart();
    if (!lifeUp) parts.life = LIVES.extraAsPoints;
    this.score.add(parts.level + parts.time + parts.boss + parts.life);
    this.emit('levelDone', { level: this.level, seconds, parts, lifeUp, boss });
  }

  finish(reason) {
    if (this.over) return;
    this.over = reason;
    this.emit('gameOver', { reason });
  }
}
