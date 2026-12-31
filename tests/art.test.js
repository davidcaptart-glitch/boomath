import test from 'node:test';
import assert from 'node:assert/strict';
import { ALIENS, HEROES, ITEMS, MONSTERS } from '../js/config.js';
import { MAPS } from '../js/ui/icons.js';
import { ALIEN_COLOR, hasModel } from '../js/render/models.js';
import * as dialogs from '../js/ui/dialogs.js';

test('cada mejora y personaje tiene icono, y cada enemigo modelo y color', () => {
  for (const k of [...Object.keys(ITEMS), ...Object.keys(HEROES)]) assert.ok(MAPS[k], `icono ${k}`);
  for (const k of Object.keys({ ...ALIENS, ...MONSTERS })) { assert.ok(hasModel(k), `modelo ${k}`); assert.match(ALIEN_COLOR[k] ?? '', /^#[0-9a-f]{6}$/, `color ${k}`); }
});
test('la ayuda, la pausa y el ranking vacío se pueden dibujar', () => {
  for (const html of [dialogs.help(true), dialogs.help(false), dialogs.pause({ mute: true, musicOn: false, music: 5 }), dialogs.audio({ mute: false, musicOn: true, music: 10 }), dialogs.ranking('9-10', 'medio', 'mezcla', [], '')]) assert.ok(html.length > 50 && !html.includes('undefined'));
});
test('planetas sin fin: ninguno se repite igual y los colores son válidos', async () => {
  const { themeFor } = await import('../js/render/themes.js');
  const names = new Set();
  for (let i = 0; i < 300; i++) { const t = themeFor(i); names.add(t.name); for (const k of ['ground', 'sky', 'leaf', 'wall', 'soil', 'trunk']) assert.match(t[k], /^#[0-9a-f]{6}$/); }
  assert.equal(names.size, 300);
});
