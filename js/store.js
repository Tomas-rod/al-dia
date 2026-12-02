// Estado en memoria + persistencia en IndexedDB (la lee también el service worker).
// Con cuenta, el estado y las fotos se guardan cifrados; la clave vive en memoria y, según el ajuste, en una sesión que vence.
import { inicial, normalizar } from './esquema.js';
import * as K from './cripto.js';

let db, cuenta = null, clave = null;
const abrir = () => new Promise((ok, mal) => {
  const r = indexedDB.open('aldia', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('fotos', { keyPath: 'id' }); };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => mal(r.error);
});
const tx = (stores, modo, f) => new Promise((ok, mal) => {
  const t = db.transaction(stores, modo), q = f(Array.isArray(stores) ? t : t.objectStore(stores));
  t.oncomplete = () => ok(q?.result);
  t.onerror = t.onabort = () => mal(t.error);
});
export const kvGet = (k) => tx('kv', 'readonly', (s) => s.get(k));
export const kvSet = (k, v) => tx('kv', 'readwrite', (s) => s.put(v, k));

// ── Fotos ──
const guardaFoto = async (f, cl) => {
  if (!cl) return f;
  const { blob, ...m } = f;
  return { id: f.id, meta: await K.cifrar(cl, { ...m, tipo: blob.type }), ...(await K.cifrarBytes(cl, await blob.arrayBuffer())) };
};
const leeFoto = async (x, cl) => {
  if (!x.cif) return x;
  const { tipo, ...m } = await K.descifrar(cl, x.meta);
  return { ...m, blob: new Blob([await K.descifrarBytes(cl, x)], { type: tipo }) };
};
export const fotos = {
  todas: async () => Promise.all((await tx('fotos', 'readonly', (s) => s.getAll())).map((x) => leeFoto(x, clave))),
  guardar: async (f) => { const x = await guardaFoto(f, clave); return tx('fotos', 'readwrite', (s) => s.put(x)); },
  borrar: (id) => tx('fotos', 'readwrite', (s) => s.delete(id)),
};

export const st = { S: inicial(), error: null, bloqueada: false };
let alRender = () => {}, alBloquear = () => {}, timer, cola = Promise.resolve();
export const onRender = (f) => { alRender = f; };
export const onBloquear = (f) => { alBloquear = f; };
export const render = () => { if (!st.bloqueada) alRender(); };
const sellarEstado = async (S, cl) => (cl ? K.cifrar(cl, S) : S);

// 'nueva' | 'lista' | 'bloqueada'
export async function cargar() {
  db = await abrir();
  cuenta = (await kvGet('cuenta')) || null;
  if (cuenta) {
    const ses = await kvGet('sesion');
    if (!ses || ses.vence < Date.now()) { await tx('kv', 'readwrite', (s) => s.delete('sesion')); st.bloqueada = true; return 'bloqueada'; }
    clave = ses.clave;
  }
  return (await leerEstado()) ? 'lista' : 'nueva';
}
async function leerEstado() {
  const x = await kvGet('estado');
  st.S = x ? normalizar(x.cif ? await K.descifrar(clave, x) : x) : inicial();
  return !!x;
}
// Los guardados van en fila: el cifrado es asíncrono y no deben pisarse.
export function flush() {
  clearTimeout(timer);
  timer = null;
  if (!db || st.bloqueada) return cola;
  const foto = JSON.stringify(st.S), cl = clave;
  cola = cola.then(async () => {
    try { await kvSet('estado', await sellarEstado(JSON.parse(foto), cl)); st.error = null; } catch (e) {
      if (!st.error) { st.error = e; document.dispatchEvent(new CustomEvent('error-guardado')); }
    }
  });
  return cola;
}
export function guardar() { clearTimeout(timer); timer = setTimeout(flush, 120); }
// Cambia el estado, guarda y redibuja.
export function commit(f) { const r = f?.(st.S); guardar(); render(); return r; }

// ── Cuenta ──
export const hayCuenta = () => !!cuenta;
export const usuario = () => cuenta?.usuario || '';
export async function renovarSesion() {
  if (!clave) return;
  const m = st.S.cfg.bloqueo;
  if (m > 0) await kvSet('sesion', { clave, vence: Date.now() + m * 60000 });
  else await tx('kv', 'readwrite', (s) => s.delete('sesion'));
}
export async function entrar(u, pass) {
  clave = await K.abrirCuenta(cuenta, u, pass);
  await leerEstado();
  st.bloqueada = false;
  await renovarSesion();
}
export async function bloquear() {
  if (!cuenta || st.bloqueada) return;
  await flush();
  clave = null;
  st.bloqueada = true;
  st.S = inicial();
  await tx('kv', 'readwrite', (s) => s.delete('sesion'));
  alBloquear();
}
// Reescribe todo con otra cuenta (o sin cuenta) en una sola transacción.
async function reescribir(S, fs, cta, cl) {
  clearTimeout(timer);
  timer = null;
  await cola;
  const est = await sellarEstado(S, cl), ff = await Promise.all(fs.map((f) => guardaFoto(f, cl)));
  await tx(['kv', 'fotos'], 'readwrite', (t) => {
    const kv = t.objectStore('kv'), fo = t.objectStore('fotos');
    kv.put(est, 'estado');
    if (cta) kv.put(cta, 'cuenta'); else kv.delete('cuenta');
    kv.delete('sesion');
    fo.clear();
    ff.forEach((f) => fo.put(f));
  });
  cuenta = cta; clave = cl; st.S = S; st.bloqueada = false;
  await renovarSesion();
}
export async function crearCuenta(u, pass) { const r = await K.crearCuenta(u, pass); await reescribir(st.S, await fotos.todas(), r.cuenta, r.clave); }
export async function quitarCuenta(pass) { await K.abrirCuenta(cuenta, cuenta.usuario, pass); await reescribir(st.S, await fotos.todas(), null, null); }
export async function cambiarPass(actual, nueva) { const c = await K.cambiarPass(cuenta, actual, nueva); await kvSet('cuenta', c); cuenta = c; }
// Importación: `otra` = {cuenta, clave} del backup, que se adopta si acá todavía no hay ninguna abierta.
export async function importarTodo(S, fs, otra) {
  const adoptar = otra && (!cuenta || st.bloqueada);
  if (!adoptar && st.bloqueada) throw new Error('Primero entrá con tu contraseña');
  await reescribir(S, fs ?? (await fotos.todas()), adoptar ? otra.cuenta : cuenta, adoptar ? otra.clave : clave);
}
export async function sellarBackup(texto) { return cuenta ? K.sellar(cuenta, clave, texto) : texto; }
export async function borrarTodo() {
  clearTimeout(timer);
  timer = null;
  await cola;
  await tx(['kv', 'fotos'], 'readwrite', (t) => { t.objectStore('kv').clear(); t.objectStore('fotos').clear(); });
  cuenta = clave = null;
  st.bloqueada = false;
  st.S = inicial();
}

let oculta = 0;
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) { oculta = Date.now(); if (timer) flush(); return; }
  if (!clave) return;
  // Con "cada vez que la abro" se da un minuto de gracia para cambiar de app.
  const lim = (st.S.cfg.bloqueo || 1) * 60000;
  if (oculta && Date.now() - oculta > lim) await bloquear(); else await renovarSesion();
});
addEventListener('pagehide', () => { if (timer) flush(); });
setInterval(() => { if (clave && !document.hidden) renovarSesion(); }, 60000);
