// Personajes y objetos hechos de cajas. Miran hacia +Z (a cámara) cuando ry = 0.
import { MAT, node, ROOT } from './gl.js';

const INK = '#1d2030', WHITE = '#ffffff';
const eye = (g, n, x, y, z, s, look = 0) => {
  g.box(n, x, y, z, s, s, 0.05, WHITE);
  g.box(n, x + look * s * 0.2, y - s * 0.06, z + 0.03, s * 0.5, s * 0.5, 0.03, INK);
};

// Personajes elegibles. Solo cambia el aspecto: todos corren y resisten igual.
const HEROES = {
  nova: { body: '#f4f6fb', trim: '#ff7a2f', belt: '#2c6bd1', pack: '#7d8798', head(g, n, t) {
    g.box(n, 0, 0.83, 0, 0.5, 0.44, 0.46, '#f4f6fb');
    g.box(n, 0, 0.83, 0.22, 0.4, 0.28, 0.06, '#1e4f78');
    g.box(n, -0.09, 0.89, 0.26, 0.14, 0.07, 0.02, '#9fe6ff', 0, { glow: 0.6 });
    g.box(n, 0.18, 1.1, -0.08, 0.05, 0.16, 0.05, '#7d8798');
    g.box(n, 0.18, 1.2, -0.08, 0.1, 0.1, 0.1, '#ff7a2f', 0, { glow: 0.4 });
  } },
  tuerca: { body: '#8fa3b8', trim: '#ffd23f', belt: '#3a4058', pack: '#e8413c', head(g, n, t) {
    g.box(n, 0, 0.82, 0, 0.52, 0.4, 0.44, '#a9bccf', MAT.stone);
    g.box(n, 0, 0.86, 0.22, 0.42, 0.16, 0.05, INK);
    const blink = Math.sin(t * 1.3) > 0.97 ? 0.02 : 0.1;
    for (const s of [-1, 1]) { g.box(n, s * 0.11, 0.86, 0.25, 0.1, blink, 0.03, '#6dffd2', MAT.glow); g.box(n, s * 0.29, 0.82, 0, 0.08, 0.18, 0.18, '#ffd23f'); }
    g.box(n, 0, 0.7, 0.23, 0.24, 0.05, 0.03, INK);
    g.box(n, 0, 1.08, 0, 0.06, 0.14, 0.06, '#59617a');
    g.box(n, 0, 1.18, 0, 0.13, 0.11, 0.13, '#ff3d3d', 0, { glow: 0.5 + 0.4 * Math.sin(t * 5) });
  } },
  miska: { body: '#f08a3c', trim: '#fff1dc', belt: '#35c6e8', pack: '#35c6e8', tail: '#f08a3c', head(g, n, t) {
    g.box(n, 0, 0.82, 0, 0.52, 0.42, 0.44, '#f08a3c', MAT.noise);
    g.box(n, 0, 0.72, 0.22, 0.28, 0.17, 0.06, '#fff1dc');
    g.box(n, 0, 0.78, 0.26, 0.08, 0.05, 0.03, '#ff7f9a');
    for (const s of [-1, 1]) {
      g.box(n, s * 0.17, 1.08, 0, 0.16, 0.16, 0.12, '#f08a3c'); g.box(n, s * 0.17, 1.07, 0.06, 0.08, 0.1, 0.02, '#ff9fb2');
      g.box(n, s * 0.15, 0.88, 0.23, 0.1, 0.13, 0.03, INK); g.box(n, s * 0.13, 0.91, 0.25, 0.04, 0.05, 0.02, WHITE);
      g.box(n, s * 0.13, 1.01, -0.05, 0.06, 0.04, 0.3, '#b85a1a');
    }
  } },
  dino: { body: '#4fbf6a', trim: '#f7e08a', belt: '#f7e08a', pack: '#2f8a48', tail: '#4fbf6a', head(g, n, t) {
    g.box(n, 0, 0.86, -0.02, 0.48, 0.42, 0.42, '#4fbf6a', MAT.noise);
    g.box(n, 0, 0.76, 0.26, 0.42, 0.2, 0.2, '#4fbf6a', MAT.noise);
    for (const s of [-1, 1]) { eye(g, n, s * 0.14, 0.96, 0.2, 0.14); g.box(n, s * 0.09, 0.83, 0.365, 0.05, 0.04, 0.02, INK); g.box(n, s * 0.13, 0.65, 0.31, 0.06, 0.05, 0.05, WHITE); }
    [[1.12, 0.08], [1.08, -0.12], [0.92, -0.26]].forEach(([y, z]) => g.box(n, 0, y, z, 0.1, 0.15, 0.14, '#ff8a3d'));
  } },
  kai: { body: '#e8413c', trim: '#c98556', belt: '#f4f6fb', pack: '#2c6bd1', legs: '#33415f', head(g, n, t) {
    g.box(n, 0, 0.81, 0, 0.44, 0.4, 0.4, '#c98556');
    for (const s of [-1, 1]) g.box(n, s * 0.11, 0.82, 0.21, 0.08, 0.11, 0.03, INK);
    g.box(n, 0, 0.69, 0.21, 0.16, 0.05, 0.03, WHITE);
    g.box(n, 0, 0.86, -0.12, 0.48, 0.3, 0.22, '#3a2418');
    g.box(n, 0, 1.03, 0, 0.5, 0.14, 0.46, '#ffd23f'); g.box(n, 0, 0.98, 0.3, 0.42, 0.05, 0.2, '#e0a91c');
  } },
  luma: { body: '#8e5be0', trim: '#7a4a2e', belt: '#ffd23f', pack: '#ff5f8f', legs: '#3b2a63', head(g, n, t) {
    g.box(n, 0, 0.81, 0, 0.44, 0.4, 0.4, '#8a5535');
    for (const s of [-1, 1]) {
      g.box(n, s * 0.11, 0.82, 0.21, 0.08, 0.12, 0.03, INK); g.box(n, s * 0.095, 0.85, 0.23, 0.03, 0.04, 0.02, WHITE);
      g.box(n, s * 0.3, 1.05, -0.04, 0.24, 0.24, 0.24, '#2a1a20', MAT.noise); g.box(n, s * 0.24, 0.96, -0.02, 0.1, 0.08, 0.16, '#ff5f8f');
    }
    g.box(n, 0, 0.69, 0.21, 0.14, 0.04, 0.03, '#ffb0a0');
    g.box(n, 0, 1.0, -0.03, 0.48, 0.14, 0.44, '#2a1a20', MAT.noise); g.box(n, 0, 0.82, -0.17, 0.48, 0.34, 0.12, '#2a1a20', MAT.noise);
  } },
};

export function character(g, parent, hero, { t, walking, stunned, shield }) {
  const h = HEROES[hero] || HEROES.nova, swing = walking ? Math.sin(t * 14) * 0.75 : 0;
  const n = node(parent, 0, walking ? Math.abs(Math.sin(t * 14)) * 0.05 : Math.sin(t * 2.5) * 0.012, 0, { rz: stunned ? Math.sin(t * 9) * 0.16 : 0 });
  for (const s of [-1, 1]) {
    const leg = node(n, s * 0.11, 0.28, 0, { rx: s * swing });
    g.box(leg, 0, -0.1, 0, 0.18, 0.22, 0.2, h.legs || h.body);
    g.box(leg, 0, -0.23, 0.02, 0.2, 0.1, 0.26, h.legs ? h.belt : h.trim);
    const arm = node(n, s * 0.29, 0.56, 0, { rx: -s * swing, rz: stunned ? s * 2.4 : s * 0.08 });
    g.box(arm, 0, -0.1, 0, 0.14, 0.24, 0.18, h.body);
    g.box(arm, 0, -0.25, 0, 0.15, 0.1, 0.19, h.trim);
  }
  g.box(n, 0, 0.44, 0, 0.42, 0.34, 0.27, h.body);
  g.box(n, 0, 0.35, 0, 0.44, 0.07, 0.29, h.belt);
  g.box(n, 0.09, 0.5, 0.14, 0.13, 0.1, 0.03, '#ffd23f');
  g.box(n, 0, 0.48, -0.21, 0.32, 0.32, 0.16, h.pack);
  if (h.tail) { const q = node(n, 0, 0.3, -0.18, { rx: -0.7, ry: Math.sin(t * 5) * 0.4 }); g.box(q, 0, 0, -0.2, 0.13, 0.13, 0.42, h.tail); }
  h.head(g, n, t);
  if (stunned) stars(g, parent, 1.35, t);
  if (shield) {
    const p = node(parent, 0, 0.6, 0, { ry: t * 0.8, s: 1 + Math.sin(t * 4) * 0.03 });
    g.box(p, 0, 0, 0, 1.0, 1.3, 1.0, '#5fd8ff', MAT.glow, { alpha: 0.3 });
  }
}

export function stars(g, parent, y, t) {
  for (let i = 0; i < 4; i++) {
    const a = t * 5 + (i * Math.PI) / 2;
    g.box(node(parent, Math.cos(a) * 0.36, y, Math.sin(a) * 0.36, { ry: a, rx: a }), 0, 0, 0, 0.12, 0.12, 0.12, '#ffe14d', MAT.glow);
  }
}

const ALIEN = {
  verde(g, n, t) {
    const w = Math.sin(t * 8) * 0.03;
    g.box(n, 0, 0.42, 0, 0.62, 0.56 + w, 0.56, '#58d054', MAT.noise);
    for (const [x, z] of [[-0.2, 0.15], [0.2, 0.15], [-0.2, -0.15], [0.2, -0.15]]) g.box(n, x, 0.07, z, 0.18, 0.14, 0.18, '#3aa03b');
    eye(g, n, 0, 0.5, 0.29, 0.32, Math.sin(t * 1.7));
    g.box(n, 0, 0.24, 0.29, 0.2, 0.06, 0.03, INK);
    g.box(n, 0, 0.78, 0, 0.06, 0.2, 0.06, '#3aa03b');
    g.box(n, 0, 0.92, 0, 0.15, 0.15, 0.15, '#c8ff6b', 0, { glow: 0.5 });
  },
  rojo(g, n, t) {
    g.box(n, 0, 0.45, 0, 0.7, 0.6, 0.58, '#e8413c', MAT.noise);
    for (const s of [-1, 1]) {
      g.box(node(n, s * 0.2, 0.13, 0, { rx: Math.sin(t * 12) * 0.5 * s }), 0, -0.04, 0, 0.2, 0.2, 0.24, '#9c2230');
      g.box(node(n, s * 0.3, 0.84, 0, { rz: -s * 0.45 }), 0, 0, 0, 0.13, 0.28, 0.13, '#ffe9c2');
      eye(g, n, s * 0.17, 0.52, 0.3, 0.19, -s * 0.6);
      g.box(node(n, s * 0.17, 0.66, 0.32, { rz: s * 0.4 }), 0, 0, 0, 0.27, 0.07, 0.06, INK);
    }
    g.box(n, 0, 0.28, 0.3, 0.44, 0.15, 0.03, INK);
    for (const x of [-0.14, 0, 0.14]) g.box(n, x, 0.31, 0.32, 0.08, 0.08, 0.03, WHITE);
  },
  amarillo(g, n, t) {
    for (const s of [-1, 1]) g.box(node(n, s * 0.12, 0.26, 0, { rx: Math.sin(t * 20) * 0.9 * s }), 0, -0.12, 0, 0.09, 0.26, 0.1, '#c98316');
    g.box(n, 0, 0.48, 0, 0.42, 0.46, 0.36, '#ffd12e', MAT.noise);
    g.box(n, 0, 0.42, 0, 0.44, 0.08, 0.38, '#3b3340');
    for (const s of [-1, 1]) { g.box(n, s * 0.15, 0.78, 0, 0.06, 0.18, 0.06, '#c98316'); eye(g, n, s * 0.15, 0.94, 0.08, 0.2, s * 0.3); g.box(n, s * 0.15, 0.94, 0, 0.21, 0.21, 0.14, '#ffd12e'); }
    g.box(n, 0, 0.56, 0.19, 0.18, 0.06, 0.03, INK);
  },
  azul(g, n, t) {
    const f = node(n, 0, 0.12 + Math.sin(t * 3) * 0.05, 0);
    g.box(f, 0, 0.52, 0, 0.66, 0.48, 0.6, '#3b8dff', MAT.noise);
    g.box(f, 0, 0.8, 0, 0.46, 0.12, 0.42, '#7fb9ff');
    for (let i = 0; i < 4; i++) g.box(node(f, (i - 1.5) * 0.17, 0.28, i % 2 ? 0.14 : -0.14, { rx: Math.sin(t * 5 + i) * 0.4 }), 0, -0.1, 0, 0.1, 0.28, 0.1, '#7fb9ff');
    for (const s of [-1, 1]) eye(g, f, s * 0.16, 0.56, 0.31, 0.19);
    g.box(f, 0, 0.38, 0.31, 0.12, 0.1, 0.03, INK);
  },
  morado(g, n, t, a) {
    g.box(n, 0, 0.46, 0, 0.84, 0.66, 0.7, '#9a55e0', MAT.noise);
    for (const s of [-1, 1]) { g.box(n, s * 0.24, 0.07, 0, 0.28, 0.14, 0.4, '#5f2fa0'); g.box(n, s * 0.47, 0.42, 0.05, 0.14, 0.34, 0.26, '#7b3cc4'); eye(g, n, s * 0.2, 0.5, 0.36, 0.2); }
    g.box(n, 0, 0.26, 0.36, 0.34, 0.07, 0.03, INK);
    if (a.hp > 1) { // la coraza cae con el primer golpe
      g.box(n, 0, 0.82, 0, 0.92, 0.2, 0.78, '#a9b4c6', MAT.stone);
      g.box(n, 0, 0.98, 0, 0.2, 0.18, 0.5, '#ffd23f');
    }
  },
  naranja(g, n, t) {
    const k = Math.sin(t * 7);
    g.box(n, 0, 0.56, 0, 0.6, 0.5, 0.5, '#ff8a26', MAT.noise);
    g.box(node(n, -0.17, 0.3, 0, { rx: k * 0.5 }), 0, -0.13, 0.04, 0.16, 0.28, 0.18, '#b95410');
    const foot = node(n, 0.17, 0.3, 0, { rx: -k * 0.7 });
    g.box(foot, 0, -0.1, 0, 0.16, 0.24, 0.18, '#b95410');
    g.box(foot, 0, -0.22, 0.12, 0.28, 0.17, 0.42, '#2c6bd1');
    for (const s of [-1, 1]) { eye(g, n, s * 0.14, 0.64, 0.26, 0.18, 0.4); g.box(n, s * 0.36, 0.72, 0, 0.14, 0.24, 0.12, '#ffb066'); }
    g.box(n, 0.03, 0.44, 0.26, 0.26, 0.07, 0.03, WHITE);
  },
  // Sin operación: grises y sin antenas de colores, para distinguirlos de un vistazo.
  baba(g, n, t) {
    const k = Math.sin(t * 6) * 0.06;
    g.box(n, 0, 0.1, 0, 0.8 + k, 0.2, 0.7 + k, '#6d7387');
    g.box(n, 0, 0.34 - k / 2, 0, 0.62 - k, 0.36 - k, 0.54, '#868da3', MAT.noise);
    for (const s of [-1, 1]) g.box(n, s * 0.14, 0.38, 0.27, 0.1, 0.14, 0.04, INK);
    g.box(n, 0, 0.23, 0.28, 0.26, 0.05, 0.03, INK);
  },
  murci(g, n, t) {
    const f = node(n, 0, 0.3 + Math.sin(t * 9) * 0.07, 0), flap = Math.sin(t * 22) * 0.6;
    g.box(f, 0, 0.2, 0, 0.4, 0.38, 0.36, '#4a4560', MAT.noise);
    for (const s of [-1, 1]) {
      const wing = node(f, s * 0.2, 0.26, 0, { rz: s * flap });
      g.box(wing, s * 0.2, 0, 0, 0.4, 0.06, 0.34, '#6a6388');
      g.box(f, s * 0.13, 0.46, 0, 0.1, 0.16, 0.1, '#4a4560');
      g.box(f, s * 0.1, 0.24, 0.19, 0.1, 0.1, 0.03, '#ffd23f', 0, { glow: 0.5 });
      g.box(f, s * 0.07, 0.07, 0.19, 0.05, 0.09, 0.03, WHITE);
    }
  },
};
export const ALIEN_COLOR = { verde: '#58d054', rojo: '#e8413c', amarillo: '#ffd12e', azul: '#3b8dff', morado: '#9a55e0', naranja: '#ff8a26', baba: '#868da3', murci: '#6a6388' };
export const hasModel = (type) => type in ALIEN;
export function alien(g, parent, a, t) { ALIEN[a.type](g, parent, t + a.id * 1.3, a); }

export function bomb(g, parent, t, { hot = 0, remote = false, scale = 1 } = {}) {
  const n = node(parent, 0, 0.02, 0, { s: scale * (1 + Math.sin(t * (6 + hot * 14)) * 0.05) });
  const c = hot > 0.7 && Math.sin(t * 30) > 0 ? '#e23c36' : '#2d3143';
  g.box(n, 0, 0.36, 0, 0.62, 0.42, 0.42, c); g.box(n, 0, 0.36, 0, 0.42, 0.62, 0.42, c); g.box(n, 0, 0.36, 0, 0.42, 0.42, 0.62, c);
  g.box(n, 0, 0.36, 0, 0.53, 0.53, 0.53, c);
  g.box(n, -0.14, 0.56, 0.2, 0.12, 0.1, 0.16, '#6f7898');
  g.box(n, 0, 0.7, 0, 0.18, 0.1, 0.18, '#8b93a8');
  g.box(n, 0.05, 0.8, 0, 0.06, 0.14, 0.06, '#d9b98a');
  const f = 0.13 + Math.abs(Math.sin(t * 25)) * 0.07;
  g.box(n, 0.05, 0.9, 0, f, f, f, remote ? '#52e08a' : '#ffc72e', MAT.glow);
}

export function block(g, x, z, kind, th, seed) {
  if (kind === 1) g.box(ROOT, x, 0.4, z, 1, 0.8, 1, th.wall, MAT.stone, { seed });
  if (kind === 2) g.box(ROOT, x, 0.33, z, 0.94, 0.66, 0.94, th.brick, MAT.planks, { seed });
  if (kind === 3) {
    g.box(ROOT, x, 0.26, z, 0.84, 0.52, 0.7, '#f2b01e', MAT.planks, { seed });
    g.box(ROOT, x, 0.6, z, 0.88, 0.2, 0.74, '#ffd23f', MAT.stone, { seed });
    g.box(ROOT, x, 0.46, z + 0.38, 0.2, 0.24, 0.06, WHITE);
    g.box(ROOT, x, 0.44, z + 0.41, 0.07, 0.1, 0.03, INK);
  }
}

export function item(g, parent, type, t) {
  const n = node(parent, 0, 0.3 + Math.sin(t * 3) * 0.06, 0, { ry: Math.sin(t * 1.6) * 0.5 });
  g.box(node(parent, 0, 0.03, 0), 0, 0, 0, 0.74, 0.05, 0.74, '#fff3b0', MAT.glow, { alpha: 0.55 });
  const b = (...a) => g.box(n, ...a);
  switch (type) {
    case 'bomba': bomb(g, node(n, 0, -0.1, 0, { s: 0.72 }), t); b(0.28, 0.42, 0.2, 0.24, 0.08, 0.08, '#6dff8a', MAT.glow); b(0.28, 0.42, 0.2, 0.08, 0.24, 0.08, '#6dff8a', MAT.glow); break;
    case 'alcance': b(0, 0.2, 0, 0.44, 0.4, 0.3, '#ff6a1f', 0, { glow: 0.5 }); b(0, 0.42, 0, 0.26, 0.24, 0.24, '#ffa62b', 0, { glow: 0.6 }); b(0, 0.18, 0.13, 0.22, 0.26, 0.1, '#ffe36b', MAT.glow); break;
    case 'botas': for (const s of [-1, 1]) { b(s * 0.15, 0.26, -0.05, 0.2, 0.36, 0.2, '#2fb5ff'); b(s * 0.15, 0.09, 0.06, 0.2, 0.16, 0.4, '#2fb5ff'); b(s * 0.15, 0, 0.06, 0.22, 0.06, 0.42, WHITE); } break;
    case 'escudo': b(0, 0.28, 0, 0.5, 0.36, 0.12, '#35c6e8'); b(0, 0.08, 0, 0.32, 0.14, 0.12, '#35c6e8'); b(0, 0.26, 0.07, 0.12, 0.36, 0.04, WHITE); b(0, 0.3, 0.07, 0.34, 0.1, 0.04, WHITE); break;
    case 'guante': b(0, 0.24, 0, 0.42, 0.4, 0.26, '#e8413c'); b(-0.26, 0.2, 0, 0.14, 0.22, 0.2, '#e8413c'); b(0, 0.02, 0, 0.36, 0.1, 0.28, WHITE); break;
    case 'detonador': b(0, 0.16, 0, 0.48, 0.3, 0.32, '#4a5168'); b(0, 0.36, 0, 0.24, 0.12, 0.2, '#ff3d3d', 0, { glow: 0.5 }); b(0.18, 0.46, -0.1, 0.05, 0.3, 0.05, '#c9d1e3'); break;
    case 'congelar': for (const r of [0, 1.05, 2.1]) g.box(node(n, 0, 0.26, 0, { rz: r }), 0, 0, 0, 0.58, 0.1, 0.1, '#bff1ff', 0, { glow: 0.6 }); break;
    case 'corazon': b(0, 0.24, 0, 0.5, 0.2, 0.18, '#ff3d5a', 0, { glow: 0.3 }); b(0, 0.1, 0, 0.28, 0.16, 0.18, '#ff3d5a', 0, { glow: 0.3 }); for (const s of [-1, 1]) b(s * 0.14, 0.38, 0, 0.2, 0.14, 0.18, '#ff3d5a', 0, { glow: 0.3 }); break;
  }
}

const BOSS_SKIN = [['#8e4fe0', '#5f2fa0'], ['#2fae6a', '#1b7347'], ['#e8563c', '#a02b24'], ['#2f8fe0', '#1c5a9c'], ['#e0489a', '#9a2468'], ['#e8a51f', '#a86a0d']];
/** Jefe de unas 5 casillas de ancho. mouth: 0 cerrada, 1 abierta. */
export function boss(g, parent, { t, number, mouth, anger, laugh, hurt }) {
  const [skin, dark] = BOSS_SKIN[(number - 1) % BOSS_SKIN.length];
  const main = hurt && Math.sin(t * 40) > 0 ? '#ffffff' : anger > 0 ? '#ff4a35' : skin;
  const n = node(parent, 0, Math.sin(t * 2) * 0.08, 0, { rz: laugh ? Math.sin(t * 16) * 0.05 : 0 });
  g.box(n, 0, 2.55, 0, 4, 2.3, 2.4, main, MAT.noise);
  const jaw = node(n, 0, 1.35 - mouth * 0.55, 0.1, { rx: mouth * 0.12 });
  g.box(jaw, 0, -0.25, 0, 3.7, 0.7, 2.4, dark, MAT.noise);
  g.box(n, 0, 1.2, 0, 3.2, 0.9, 1.9, '#45101f');
  g.box(jaw, 0, 0.14, 0.75, 1.5, 0.18, 0.8, '#ff7f8a');
  for (let i = -3; i <= 3; i++) { g.box(n, i * 0.5, 1.33, 1.1, 0.3, 0.34, 0.2, WHITE); if (i % 2) g.box(jaw, i * 0.5, 0.2, 1.1, 0.28, 0.3, 0.2, WHITE); }
  const look = Math.sin(t * 0.9) * 0.5, eyes = 2 + ((number - 1) % 3);
  for (let i = 0; i < eyes; i++) {
    const x = (i - (eyes - 1) / 2) * (eyes === 2 ? 1.7 : 3.2 / eyes), s = eyes === 2 ? 0.95 : 0.78;
    g.box(n, x, 2.75, 1.22, s, laugh ? s * 0.45 : s, 0.1, WHITE);
    if (!laugh) g.box(n, x + look * 0.22, 2.68, 1.3, s * 0.46, s * 0.46, 0.08, INK);
    else g.box(n, x, 2.75, 1.3, s, 0.12, 0.08, INK);
  }
  for (const s of [-1, 1]) {
    g.box(node(n, s * 1, 3.42, 1.25, { rz: s * (laugh ? -0.15 : 0.28 + (anger > 0 ? 0.15 : 0)) }), 0, 0, 0, 1.4, 0.26, 0.26, INK);
    const horn = node(n, s * 1.7, 3.8, 0, { rz: -s * 0.35 });
    g.box(horn, 0, 0.2, 0, 0.6, 0.8, 0.6, '#ffe9c2', MAT.noise);
    g.box(horn, s * 0.12, 0.85, 0, 0.36, 0.6, 0.36, '#ffd79a', MAT.noise);
    const arm = node(n, s * 2.45, 2.1, 0.2, { rx: laugh ? -1.1 + Math.sin(t * 16) * 0.25 : -0.35 + Math.sin(t * 2 + s) * 0.2, rz: s * 0.15 });
    g.box(arm, 0, -0.55, 0, 0.75, 1.5, 0.8, main, MAT.noise);
    g.box(arm, 0, -1.5, 0.1, 1.05, 0.7, 1.05, dark, MAT.noise);
  }
}

export function decoration(g, kind, x, z, th, h, seed) {
  const n = node(ROOT, x, 0, z);
  if (kind === 'arbol') {
    g.box(n, 0, 0.45 * h, 0, 0.32, 0.9 * h, 0.32, th.trunk, MAT.noise, { seed });
    g.box(n, 0, 1.15 * h, 0, 1.25, 0.7, 1.25, th.leaf, MAT.noise, { seed });
    g.box(n, 0, 1.15 * h + 0.55, 0, 0.75, 0.5, 0.75, th.leaf, MAT.noise, { seed: seed + 3 });
  } else if (kind === 'cactus') {
    g.box(n, 0, 0.6 * h, 0, 0.4, 1.2 * h, 0.4, th.leaf, MAT.noise, { seed });
    g.box(n, 0.36, 0.7 * h, 0, 0.4, 0.22, 0.24, th.trunk, MAT.noise, { seed }); g.box(n, 0.48, 0.95 * h, 0, 0.22, 0.45, 0.24, th.trunk, MAT.noise, { seed });
  } else if (kind === 'seta') {
    g.box(n, 0, 0.4 * h, 0, 0.36, 0.8 * h, 0.36, th.trunk, MAT.noise, { seed });
    g.box(n, 0, 0.9 * h, 0, 1.2, 0.38, 1.2, th.leaf, MAT.noise, { seed }); g.box(n, 0, 0.9 * h + 0.28, 0, 0.75, 0.24, 0.75, th.leaf, MAT.noise, { seed });
    g.box(n, 0.36, 0.9 * h + 0.2, 0.3, 0.2, 0.06, 0.2, WHITE); g.box(n, -0.4, 0.9 * h + 0.2, -0.2, 0.24, 0.06, 0.24, WHITE);
  } else {
    const c = seed % 2 ? th.leaf : th.trunk;
    g.box(node(n, 0, 0.5 * h, 0, { rz: 0.14, ry: seed }), 0, 0, 0, 0.42, 1.2 * h, 0.42, c, 0, { glow: 0.35 });
    g.box(node(n, 0.36, 0.25 * h, 0.1, { rz: -0.4, ry: seed }), 0, 0, 0, 0.26, 0.7 * h, 0.26, c, 0, { glow: 0.35 });
  }
}
