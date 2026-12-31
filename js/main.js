import { BANDS, DIFFICULTIES, HEROES, bandForAge } from './config.js';
import { Run } from './game/run.js';
import { Renderer } from './render/renderer.js';
import { themeFor } from './render/themes.js';
import { OPS, opsForBand } from './math/operations.js';
import { Input } from './core/input.js';
import { Sound } from './core/audio.js';
import { Music, SONGS, planetSong } from './core/music.js';
import { LocalRanking, boardKey } from './storage/ranking.js';
import * as store from './storage/profile.js';
import { checkName } from './storage/nickname.js';
import { Panel } from './ui/panel.js';
import { Hud } from './ui/hud.js';
import { icon } from './ui/icons.js';
import * as dialogs from './ui/dialogs.js';

const $ = (id) => document.getElementById(id);
const ranking = new LocalRanking(); // cambiar aquí por un ranking online en el futuro
const settings = store.loadSettings();
const sound = new Sound(settings.mute), music = new Music(settings.music);
music.set({ on: settings.musicOn });
const panel = new Panel($('panel'));
const hud = new Hud($('hud'));

let renderer;
try { renderer = new Renderer($('gl'), $('fx')); } catch (e) {
  $('form').innerHTML = `<h2>No se puede iniciar Boomath</h2><p>${dialogs.esc(e.message)} Prueba con una versión reciente de Chrome, Edge, Firefox o Safari.</p>`;
  throw e;
}

let run = null, paused = false, dialogKind = null;
const playing = () => !!run && !paused && !dialogKind;

// ---------- Portada ----------
const DEFAULT_OPS = ['suma', 'resta', 'multi'];
let form = { hero: 'nova', age: null, difficulty: 'medio', ops: [...DEFAULT_OPS] };

function fillForm(p) {
  form = p ? { hero: p.hero, age: p.age, difficulty: p.difficulty, ops: [...p.ops] } : { hero: form.hero, age: null, difficulty: 'medio', ops: [...DEFAULT_OPS] };
  $('name').value = p?.name || '';
  $('hello').textContent = p ? `¡Hola otra vez, ${p.name}!` : '¿Quién juega?';
  $('otherPlayer').hidden = !p;
  $('error').textContent = '';
  drawForm();
}
function drawForm() {
  const band = form.age ? BANDS.indexOf(bandForAge(form.age)) : 0, available = opsForBand(band);
  form.ops = form.ops.filter((o) => available.includes(o));
  if (!form.ops.length) form.ops = available.filter((o) => DEFAULT_OPS.includes(o));
  $('heroes').innerHTML = Object.entries(HEROES).map(([k, name]) => `<button type="button" data-hero="${k}" aria-pressed="${form.hero === k}">${icon(k, 36)}${name}</button>`).join('');
  $('ages').innerHTML = Array.from({ length: 12 }, (_, i) => i + 5).map((a) => `<button type="button" data-age="${a}" aria-pressed="${form.age === a}">${a === 16 ? '16+' : a}</button>`).join('');
  const tip = form.age ? store.suggestDifficulty(store.loadLast($('name').value), BANDS[band].id) : null;
  $('levels').innerHTML = Object.values(DIFFICULTIES).map((d) => `<button type="button" data-level="${d.id}" aria-pressed="${form.difficulty === d.id}">${d.name}${d.id === tip ? '<small>Sugerida</small>' : ''}</button>`).join('');
  $('ops').innerHTML = available.map((k) => `<button type="button" data-op="${k}" aria-pressed="${form.ops.includes(k)}" style="--c:${OPS[k].color}"><i>${OPS[k].sym}</i>${OPS[k].name}</button>`).join('');
  $('allOps').textContent = form.ops.length === available.length ? 'Solo una' : 'Todas';
  $('board').textContent = form.age ? `Ranking: ${BANDS[band].id} años · ${DIFFICULTIES[form.difficulty].name} · ${dialogs.opsLabel(form.ops)}` : 'Elige tu edad para ver todas tus operaciones.';
}
$('heroes').addEventListener('click', (e) => { const k = e.target.closest('[data-hero]')?.dataset.hero; if (k) { form.hero = k; drawForm(); $('heroes').querySelector(`[data-hero=${k}]`).focus(); sound.play('pickup', {}); } });
$('ages').addEventListener('click', (e) => { const b = e.target.closest('[data-age]'); if (b) { form.age = Number(b.dataset.age); $('error').textContent = ''; drawForm(); $('ages').querySelector(`[data-age="${form.age}"]`).focus(); } });
$('levels').addEventListener('click', (e) => { const k = e.target.closest('[data-level]')?.dataset.level; if (k) { form.difficulty = k; drawForm(); $('levels').querySelector(`[data-level=${k}]`).focus(); } });
$('name').addEventListener('input', drawForm); // la sugerencia depende del apodo
$('ops').addEventListener('click', (e) => {
  const op = e.target.closest('[data-op]')?.dataset.op;
  if (!op) return;
  if (!form.ops.includes(op)) form.ops.push(op);
  else if (form.ops.length > 1) form.ops = form.ops.filter((o) => o !== op);
  else { $('board').textContent = 'Deja al menos una operación activada.'; return; }
  drawForm();
  $('ops').querySelector(`[data-op="${op}"]`).focus();
});
$('allOps').addEventListener('click', () => { const all = opsForBand(form.age ? BANDS.indexOf(bandForAge(form.age)) : 0); form.ops = form.ops.length === all.length ? [all[0]] : all; drawForm(); });
$('otherPlayer').addEventListener('click', () => { store.forgetProfile(); fillForm(null); $('name').focus(); });
$('showAudio').addEventListener('click', () => openDialog('audio', dialogs.audio(settings)));
$('showHelp').addEventListener('click', () => openDialog('help', dialogs.help(false)));
$('showRanking').addEventListener('click', () => showRanking(form.age ? bandForAge(form.age).id : BANDS[0].id, form.difficulty, form.ops.length === 1 ? form.ops[0] : 'mezcla'));
$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  const n = checkName($('name').value);
  if (!n.ok) { $('error').textContent = n.error; $('name').focus(); return; }
  if (!form.age) { $('error').textContent = 'Elige tu edad.'; return; }
  const profile = { name: n.name, hero: form.hero, age: form.age, difficulty: form.difficulty, ops: Object.keys(OPS).filter((o) => form.ops.includes(o)) };
  store.saveProfile(profile);
  startRun(profile, $('training').checked);
});

// ---------- Partida ----------
function stageRect() {
  const r = $(run ? 'stage' : 'logo').getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
}

function startRun(profile, training) {
  sound.unlock();
  document.activeElement?.blur();
  $('home').hidden = true;
  $('game').hidden = false;
  closeDialog();
  paused = false;
  input.reset();
  panel.reset();
  renderer.clearFx();
  const r = $('stage').getBoundingClientRect();
  run = new Run({ profile, training, emit: onEvent, portrait: () => { const s = $('stage').getBoundingClientRect(); return (s.width ? s : r).height > (s.width ? s : r).width * 1.02; } });
  syncStage();
  if (!settings.tutorial) { settings.tutorial = true; store.saveSettings(settings); openDialog('tutorial', dialogs.help(true)); }
}
function syncStage() { $('game').classList.toggle('boss', run.stage.kind === 'boss'); panel.reset(); input.reset(); }

function goHome() {
  run = null;
  paused = false;
  $('game').hidden = true;
  $('home').hidden = false;
  closeDialog();
  renderer.clearFx();
  fillForm(store.loadProfile());
}

function onEvent(type, d) {
  if (!run) return;
  renderer.onEvent(type, d, run);
  sound.play(type, d);
  if (navigator.vibrate && document.body.classList.contains('touch') && !settings.mute && ['heartLost', 'stunned', 'bossHit'].includes(type)) navigator.vibrate(60);
  if (type === 'grab') say(`Llevas el ${d.value}`);
  if (type === 'angry') say(`${d.q.text} no da ese número`);
  if (type === 'bossLaugh') panel.showSolution(d.q);
  if (type === 'levelDone') openDialog('level', dialogs.levelDone(run, { ...d, planet: themeFor(run.bossesBeaten).name }));
  if (type === 'gameOver') showGameOver();
}
const say = (t) => { $('live').textContent = t; };

async function showGameOver() {
  // Dejar la partida a medias no baja la sugerencia.
  if (run.over !== 'fin' || run.level >= 5) store.saveLast(run.profile.name, { band: run.band.id, difficulty: run.difficulty.id, level: run.level });
  const board = boardKey(run.band.id, run.difficulty.id, run.profile.ops);
  openDialog('over', dialogs.gameOver(run, await ranking.standing(board, run.profile.name, run.score.points)));
}
async function saveScore(name) {
  const board = boardKey(run.band.id, run.difficulty.id, run.profile.ops), points = run.score.points;
  const result = await ranking.save(board, { name, points, level: run.level });
  store.saveProfile({ ...run.profile, name });
  run.profile.name = name;
  openDialog('saved', dialogs.saved(run, name, await ranking.standing(board, name, points), await ranking.list(board), result, store.temporaryStorage));
}
async function showRanking(band, difficulty, op) {
  if (op !== 'mezcla' && !opsForBand(BANDS.findIndex((b) => b.id === band)).includes(op)) op = 'mezcla';
  openDialog('ranking', dialogs.ranking(band, difficulty, op, await ranking.list(`${band}|${difficulty}|${op}`), $('name').value.trim()));
}

// ---------- Diálogos ----------
function openDialog(kind, html) {
  dialogKind = kind;
  $('dialog').innerHTML = html;
  $('veil').classList.toggle('solid', kind === 'pause'); // en pausa no se pueden mirar las operaciones
  $('veil').hidden = false;
  $('dialog').scrollTop = 0;
  input.reset();
  ($('dialog').querySelector('.btn.go') || $('dialog')).focus({ preventScroll: true });
}
function closeDialog() { dialogKind = null; $('veil').hidden = true; $('dialog').innerHTML = ''; }
function pause() { if (playing() && !run.over) { paused = true; openDialog('pause', dialogs.pause(settings)); } }

const dialogActions = {
  close: closeDialog,
  resume() { paused = false; closeDialog(); },
  next() { closeDialog(); renderer.clearFx(); run.nextLevel(); syncStage(); },
  again() { startRun(run.profile, run.training); },
  home: goHome,
  mute() { setAudio({ mute: !settings.mute }, 'mute'); },
  music: toggleMusic,
  musicDown() { const level = settings.music - 1; setAudio(level ? { music: level } : { musicOn: false }, 'musicDown'); },
  musicUp() { setAudio(settings.musicOn ? { music: Math.min(10, settings.music + 1) } : { musicOn: true, music: 1 }, 'musicUp'); },
  quit() { paused = false; closeDialog(); run.finish('fin'); },
};
$('dialog').addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) { sound.unlock(); sound.play('click'); dialogActions[b.dataset.do](); } });
$('dialog').addEventListener('change', (e) => { if (e.target.dataset.rank) { const v = (k) => $('dialog').querySelector(`[data-rank=${k}]`).value; showRanking(v('band'), v('difficulty'), v('op')); } });
$('dialog').addEventListener('submit', (e) => {
  e.preventDefault();
  const field = $('dialog').querySelector('#saveName'), n = checkName(field.value);
  if (n.ok) saveScore(n.name); else { $('dialog').querySelector('.error').textContent = n.error; field.focus(); }
});
addEventListener('keydown', (e) => {
  if (!dialogKind) return;
  if (e.key === 'Escape') { if (dialogKind === 'pause') { e.preventDefault(); dialogActions.resume(); } else if (['help', 'ranking', 'audio'].includes(dialogKind)) closeDialog(); }
  if (e.key === 'Tab') { // el foco no sale del diálogo
    const all = [...$('dialog').querySelectorAll('button, input, select')], i = all.indexOf(document.activeElement);
    if (all.length && (e.shiftKey ? i <= 0 : i === all.length - 1)) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0].focus(); }
  }
}, true);

// ---------- Acciones ----------
const actions = {
  bomb() { if (run.stage.kind === 'arena') run.stage.placeBomb(); },
  detonate() { run.stage.detonate?.(); },
  digit(n) { run.stage.select?.(n - 1); },
  option(i) { run.stage.throwBomb?.(i); },
  pause,
};
const input = new Input({ joystick: $('joy'), knob: $('knob'), actions, active: playing });

// Los botones responden al tocar, no al soltar. El clic sin puntero cubre lectores de pantalla.
function press(e) {
  const b = e.target.closest('button');
  if (!b || !playing()) return;
  if (e.type === 'click' && e.detail !== 0) return;
  e.preventDefault();
  sound.unlock();
  const { act, slot, option } = b.dataset;
  if (act) actions[act](); else if (slot) actions.digit(Number(slot) + 1); else if (option && !b.disabled) actions.option(Number(option));
}
for (const id of ['panel', 'actions']) for (const t of ['pointerdown', 'click']) $(id).addEventListener(t, press);
$('pause').innerHTML = icon('pausa', 24);
$('pause').addEventListener('click', pause);
// ---------- Música y sonido ----------
const silent = () => settings.mute && !settings.musicOn;
function setAudio(change, focus) {
  Object.assign(settings, change);
  if (settings.musicOn && !settings.music) settings.music = 5;
  sound.mute = settings.mute;
  music.set({ level: settings.music, on: settings.musicOn });
  store.saveSettings(settings);
  drawMute();
  const box = $('dialog').querySelector('#audio');
  if (box) {
    box.outerHTML = dialogs.audioControls(settings);
    const same = $('dialog').querySelector(`[data-do=${focus}]`);
    (same && !same.disabled ? same : $('dialog').querySelector('[data-do=music]')).focus();
  }
}
function toggleMusic() { setAudio({ musicOn: !settings.musicOn }, 'music'); }
/** El botón de la barra lo calla todo, o lo devuelve todo. */
function toggleMute() { const quiet = !silent(); setAudio({ mute: quiet, musicOn: !quiet }); }
const drawMute = () => { $('mute').innerHTML = icon(silent() ? 'mudo' : 'sonido', 24); $('mute').setAttribute('aria-label', silent() ? 'Activar música y sonido' : 'Silenciar todo'); };
addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest?.('input, select')) { sound.unlock(); toggleMusic(); } });

/** Elige el tema según la pantalla. */
function updateMusic() {
  if (sound.ctx) music.attach(sound.ctx);
  const s = run && !run.over ? run.stage : null;
  if (!s) music.play('portada', SONGS.portada);
  else if (s.kind === 'boss') music.play(`jefe${s.number}`, SONGS.jefe);
  else music.play(`planeta${run.bossesBeaten}`, planetSong(run.bossesBeaten));
  music.rush = s && (s.kind === 'boss' ? s.time < 10 : s.hurry) ? 1.2 : 1;
  music.set({ ducked: !!run && !!dialogKind });
  music.tick();
}
setInterval(() => { if (!document.hidden) updateMusic(); }, 60);
$('mute').addEventListener('click', toggleMute);
drawMute();

const setTouch = () => document.body.classList.add('touch');
if (matchMedia('(pointer: coarse)').matches) setTouch();
addEventListener('pointerdown', (e) => { sound.unlock(); if (e.pointerType === 'touch') setTouch(); }, true);
document.addEventListener('contextmenu', (e) => { if (run) e.preventDefault(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { pause(); sound.ctx?.suspend(); } else if (sound.ctx) sound.ctx.resume();
});
addEventListener('resize', () => { renderer.resize(); panel.key = ''; });

// ---------- Bucle ----------
const STEP = 1 / 60;
let last = performance.now(), rest = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  if (playing()) {
    rest += dt;
    while (rest >= STEP && playing()) { rest -= STEP; run.update(STEP, input.direction); }
  } else rest = 0;
  if (run) {
    hud.render(run);
    panel.render(run);
    const loaded = run.stage.loaded ?? null, label = `BOMBA${loaded !== null ? `<b>${loaded}</b>` : ''}<kbd>Espacio</kbd>`;
    if ($('bomb').dataset.label !== label) { $('bomb').dataset.label = label; $('bomb').innerHTML = label; }
    $('detonate').hidden = !run.stats.detonator || run.stage.kind === 'boss';
  }
  renderer.frame(Math.min(dt, 0.05), { run, rect: stageRect(), hero: form.hero });
}
fillForm(store.loadProfile());
requestAnimationFrame(loop);

// Ayuda para pruebas, solo en local.
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.boomath = { get run() { return run; }, renderer, panel, syncStage, ranking, music, sound };
