// Apodos sin apellidos ni palabras feas.
export const MAX_NAME = 12;

// Se rechazan si aparecen en cualquier parte del apodo.
const ANYWHERE = ['mierda', 'cabron', 'gilipoll', 'maricon', 'pendej', 'chinga', 'follar', 'joder', 'coño', 'hijoput', 'hijaput', 'subnormal', 'zorra', 'fuck', 'bitch', 'nigger', 'nigga', 'asshole', 'hitler', 'porno', 'polla', 'verga', 'retrasad', 'imbecil', 'violador', 'cunt'];
// Cortas o contenidas en palabras normales (computadora, espectáculo): solo exactas.
const EXACT = ['puta', 'puto', 'putas', 'putos', 'putita', 'culo', 'caca', 'teta', 'tetas', 'pene', 'pito', 'nazi', 'sexo', 'sex', 'shit', 'dick', 'ano', 'cono', 'idiota', 'tonto', 'tonta', 'rape', 'fag', 'mrd', 'hdp', 'ptm', 'moro', 'sudaca'];

const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', $: 's', '@': 'a', '!': 'i' };
const plain = (s) => s.toLowerCase().replaceAll('ñ', '\u0001').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('\u0001', 'ñ')
  .replace(/[013457 8$@!]/g, (c) => LEET[c] ?? c);

export function checkName(raw) {
  const name = raw.trim();
  if (!name) return { ok: false, error: 'Escribe un apodo para jugar.' };
  if (/\s/.test(name)) return { ok: false, error: 'Usa un apodo de una sola palabra, sin apellidos.' };
  if ([...name].length > MAX_NAME) return { ok: false, error: `Como mucho ${MAX_NAME} letras.` };
  if (!/^[\p{L}\p{N}_-]+$/u.test(name)) return { ok: false, error: 'Usa solo letras, números, guion o guion bajo.' };
  const variants = [plain(name).replace(/[_-]/g, ''), plain(name).replace(/[_\-\d]/g, ''), name.toLowerCase().replace(/[^\p{L}]/gu, '')];
  // También sin letras repetidas: «puuuta».
  const all = variants.flatMap((v) => [v, v.replace(/(.)\1+/gu, '$1')]);
  if (all.some((v) => EXACT.includes(v) || ANYWHERE.some((w) => v.includes(w)))) return { ok: false, error: 'Ese apodo no vale. Prueba con otro.' };
  return { ok: true, name };
}
