// Todos los números ajustables del juego viven aquí.

export const LIVES = { start: 3, max: 5, extraAsPoints: 500 };

export const POINTS = {
  alien: 100, maxStreak: 5, angry: 50, multi: 100, monster: 25,
  brick: 10, item: 25, level: 500, perSecond: 10,
  opChange: 25, spareShield: 150, spareHeart: 100,
  bossHit: 100, speedMax: 50, speedWindow: 8, bossBase: 2000, bossStep: 500,
};

export const PLAYER = {
  speed: 3.3, bootSpeed: 0.4, invulnerable: 2.2,
  base: { bombs: 1, range: 2, boots: 0 },
  max: { bombs: 5, range: 6, boots: 4 },
};

export const BOMB = { fuse: 2.2, remoteFuse: 8, flame: 0.5, slide: 6 };

export const DAMAGE = { stun: 1.6, stunsPerHeart: 3 };

// Alienígenas con operación. chase: probabilidad de perseguir sin estar cabreado.
export const ALIENS = {
  verde: { from: 1, speed: 1.15, hp: 1, chase: 0 },
  rojo: { from: 2, speed: 1.4, hp: 1, chase: 0.7 },
  amarillo: { from: 4, speed: 2.3, hp: 1, chase: 0 },
  azul: { from: 6, speed: 1.25, hp: 1, chase: 0 },
  morado: { from: 8, speed: 0.95, hp: 2, chase: 0 },
  naranja: { from: 11, speed: 1.5, hp: 1, chase: 0 },
};
// Monstruos sin operación: caen con cualquier bomba. weight: cuánto abundan.
export const MONSTERS = {
  baba: { from: 1, speed: 1, weight: 3 },
  murci: { from: 3, speed: 1.75, weight: 2 },
};
// La persecución del rojo crece con el nivel hasta su tope.
export const aggression = (level) => Math.min(1, 0.5 + 0.05 * level);
// Un cabreado nunca llega a correr tanto como el jugador.
export const ANGRY_TOP_SPEED = PLAYER.speed * 0.92;

export const NUMBERS = { brickChance: 0.2, swapTime: 0.3 };

// Intensidad de la partida. La edad fija el contenido; esto, cuánto aprieta.
// spread: cómo de cerca del correcto quedan los falsos. angry: segundos de cabreo.
export const DIFFICULTIES = {
  facil: { id: 'facil', name: 'Fácil', count: 0.7, speed: 0.8, time: 1.3, angry: 4, angrySpeed: 1.4, spread: 'lejos', decoys: 1, points: 1, boss: 1.25 },
  medio: { id: 'medio', name: 'Medio', count: 1, speed: 1, time: 1, angry: 6, angrySpeed: 1.7, spread: 'normal', decoys: 1, points: 1, boss: 1 },
  dificil: { id: 'dificil', name: 'Difícil', count: 1.2, speed: 1.15, time: 0.8, angry: 8, angrySpeed: 2, spread: 'cerca', decoys: 2, points: 1.5, boss: 0.85 },
};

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

// Niveles infinitos: desde el 25 la presión sigue subiendo, cada vez más despacio,
// hacia un límite que siempre se puede ganar. Devuelve de 0 a 1 sin llegar nunca a 1.
export const endless = (level) => (level <= 25 ? 0 : 1 - Math.exp(-(level - 25) / 60));
export const ENDLESS = { speed: 0.1, time: 0.25, chase: 0.2, bossTime: 0.3 };

export const BOSS = {
  every: 5, firstHp: 3, maxHp: 12, time: 30, timePerBoss: 5, bonus: 4, capExtra: 10,
  bombs: 5, lanes: 9, playerSpeed: 5, warning: 5,
};

// Ajustes por franja de edad. carry: números que se llevan encima.
// gentle: los golpes aturden en vez de quitar corazón directamente.
export const BANDS = [
  { id: '5-6', min: 5, max: 6, carry: 1, gentle: true, speed: 0.65, time: 1.5 },
  { id: '7-8', min: 7, max: 8, carry: 1, gentle: true, speed: 0.8, time: 1.3 },
  { id: '9-10', min: 9, max: 10, carry: 3, gentle: false, speed: 0.62, time: 1.2 },
  { id: '11-12', min: 11, max: 12, carry: 3, gentle: false, speed: 0.67, time: 1.1 },
  { id: '13-15', min: 13, max: 15, carry: 3, gentle: false, speed: 0.71, time: 1.05 },
  { id: '16+', min: 16, max: Infinity, carry: 3, gentle: false, speed: 0.75, time: 1 },
];
export const bandForAge = (age) => BANDS.find((b) => age >= b.min && age <= b.max) || BANDS[0];

// Personajes elegibles (solo aspecto).
export const HEROES = { nova: 'Nova', tuerca: 'Tuerca', miska: 'Miska', dino: 'Dino', kai: 'Kai', luma: 'Luma' };
