// Todos los números ajustables del juego viven aquí.

export const LIVES = { start: 3, max: 5, extraAsPoints: 500 };

export const POINTS = {
  correct: 100, speedMax: 50, speedWindow: 8, typedFactor: 1.2, maxStreak: 5,
  alien: 50, brick: 10, item: 25, level: 500, perSecond: 10,
  opChange: 25, spareShield: 150, spareHeart: 100,
  bossBase: 2000, bossStep: 500,
};

export const PLAYER = {
  speed: 3.3, bootSpeed: 0.4, invulnerable: 2.2,
  base: { bombs: 1, range: 2, boots: 0 },
  max: { bombs: 5, range: 6, boots: 4 },
};

export const BOMB = { fuse: 2.2, remoteFuse: 8, flame: 0.5, slide: 6 };

export const DAMAGE = { stun: 1.6, stunsPerHeart: 3 };

// chase: probabilidad de perseguir al jugador en cada casilla.
export const ALIENS = {
  verde: { from: 1, speed: 1.15, hp: 1, chase: 0.45 },
  rojo: { from: 2, speed: 1.4, hp: 1, chase: 0.9 },
  amarillo: { from: 4, speed: 2.3, hp: 1, chase: 0.4 },
  azul: { from: 6, speed: 1.25, hp: 1, chase: 0.6 },
  morado: { from: 8, speed: 0.95, hp: 2, chase: 0.65 },
  naranja: { from: 11, speed: 1.5, hp: 1, chase: 0.55 },
};
// Con una bomba cargada, los que no tienen ese resultado te persiguen mucho más.
export const chaseWhenLoaded = (level) => Math.min(0.92, 0.6 + 0.03 * level);
// Los que sí lo tienen se asustan: tiemblan y van a este ritmo, para poder cazarlos.
// Los primeros niveles son más tranquilos: la persecución crece hasta su tope.
export const aggression = (level) => Math.min(1, 0.5 + 0.05 * level);
export const SCARED_SPEED = 0.4;
export const ALIEN_STUN = 3.5;
export const FREEZE_TIME = 5;
export const HURRY_FACTOR = 1.5;

// Peso de cada mejora y nivel desde el que aparece.
export const ITEMS = {
  bomba: { from: 1, weight: 5 },
  alcance: { from: 1, weight: 5 },
  botas: { from: 1, weight: 4 },
  congelar: { from: 2, weight: 2.5 },
  guante: { from: 3, weight: 2 },
  detonador: { from: 4, weight: 1.5 },
  escudo: { from: 3, weight: 1 },
  corazon: { from: 3, weight: 1 },
};
export const CHEST_SHIELD_CHANCE = 0.65;

export const BOSS = {
  every: 5, firstHp: 3, time: 30, timePerBoss: 5, bonus: 4, capExtra: 10,
  bombs: 5, lanes: 9, playerSpeed: 5, warning: 5,
};

// Ajustes por franja. slow = cámara lenta al apuntar: factor y segundos.
export const BANDS = [
  { id: '5-6', chase: 0.6, min: 5, max: 6, answer: 'choice', options: 3, gentle: true, speed: 0.6, aliens: [2, 5], time: 1.6, slow: { factor: 0.15, seconds: 9 } },
  { id: '7-8', chase: 0.8, min: 7, max: 8, answer: 'choice', options: 4, gentle: true, speed: 0.75, aliens: [3, 6], time: 1.35, slow: { factor: 0.2, seconds: 7 } },
  { id: '9-10', chase: 1, min: 9, max: 10, answer: 'typed', gentle: false, speed: 0.66, aliens: [2, 7], time: 1.2, slow: { factor: 0.25, seconds: 6 } },
  { id: '11-12', chase: 1, min: 11, max: 12, answer: 'typed', gentle: false, speed: 0.72, aliens: [2, 8], time: 1.1, slow: { factor: 0.3, seconds: 5 } },
  { id: '13-15', chase: 1, min: 13, max: 15, answer: 'typed', gentle: false, speed: 0.76, aliens: [2, 8], time: 1.05, slow: { factor: 0.3, seconds: 5 } },
  { id: '16+', chase: 1, min: 16, max: Infinity, answer: 'typed', gentle: false, speed: 0.8, aliens: [2, 8], time: 1, slow: { factor: 0.35, seconds: 4 } },
];
export const bandForAge = (age) => BANDS.find((b) => age >= b.min && age <= b.max) || BANDS[0];

// Personajes elegibles (solo aspecto).
export const HEROES = { nova: 'Nova', tuerca: 'Tuerca', miska: 'Miska', dino: 'Dino', kai: 'Kai', luma: 'Luma' };
