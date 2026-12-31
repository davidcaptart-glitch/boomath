// Un planeta por cada jefe derrotado; después se repiten.
export const THEMES = [
  { name: 'Pradera Cúbica', ground: '#6cbf4b', ground2: '#62b244', soil: '#8a5a36', wall: '#8d95a3', brick: '#c98a4b', sky: '#8fd3ff', deco: 'arbol', leaf: '#3f9a3c', trunk: '#7a4d2b' },
  { name: 'Dunas de Marmita', ground: '#ecc873', ground2: '#e3bc63', soil: '#c08a45', wall: '#b5603c', brick: '#e0a04a', sky: '#ffcf9c', deco: 'cactus', leaf: '#4f9d4a', trunk: '#3f8a40' },
  { name: 'Glaciar Tintín', ground: '#e4f1fb', ground2: '#d4e7f6', soil: '#8db7d8', wall: '#5f93c9', brick: '#9c7a5c', sky: '#b7dcf5', deco: 'arbol', leaf: '#4c8f86', trunk: '#6b4a34' },
  { name: 'Volcán Tostado', ground: '#5b4a52', ground2: '#524149', soil: '#ff7a2e', wall: '#2f2a35', brick: '#a5533a', sky: '#f2946b', deco: 'cristal', leaf: '#ff9d3c', trunk: '#ffcf5a' },
  { name: 'Bosque de Setas', ground: '#6a9f86', ground2: '#5f937b', soil: '#5a4468', wall: '#7d6ba0', brick: '#d2a679', sky: '#c9b2ec', deco: 'seta', leaf: '#e2504c', trunk: '#f3e6cf' },
  { name: 'Mina Estelar', ground: '#54608f', ground2: '#4b5784', soil: '#2f3761', wall: '#8a99d6', brick: '#b98052', sky: '#28305c', deco: 'cristal', leaf: '#5fe3d6', trunk: '#c58bff' },
];
const roman = (n) => [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
  .reduce((out, [v, s]) => { while (n >= v) { out += s; n -= v; } return out; }, '');

/** Gira el tono de un color hexadecimal conservando su claridad. */
export function turnHue(hex, degrees) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return hex;
  const s = d / (1 - Math.abs(2 * l - 1)), h = 60 * (max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4) + degrees;
  const f = (n) => { const k = (((n + h / 30) % 12) + 12) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
  return `#${f(0)}${f(8)}${f(4)}`;
}

const cache = new Map();
/** Un planeta por jefe, sin fin: tras dar la vuelta, cada planeta vuelve con otros colores. */
export function themeFor(bosses) {
  const base = THEMES[bosses % THEMES.length], lap = Math.floor(bosses / THEMES.length);
  if (!lap) return base;
  if (!cache.has(bosses)) {
    const turn = lap * 67, th = { ...base, name: `${base.name} ${roman(lap + 1)}` };
    for (const k of ['ground', 'ground2', 'soil', 'sky', 'leaf', 'trunk', 'wall']) th[k] = turnHue(base[k], turn);
    cache.set(bosses, th);
  }
  return cache.get(bosses);
}
