// Backup completo: JSON (con fotos) y Excel (sin fotos).
import { TABLAS, normalizar } from './esquema.js';
import { ejercicio } from './catalogo.js';
import { escribir, leer } from './xlsx.js';

const HOJAS = {
  ingresos: 'Ingresos', ahorros: 'Ahorro', fijos: 'Gastos fijos', subs: 'Suscripciones', gastos: 'Gastos diarios', trabajo: 'Días trabajados', cobros: 'Cobros', ejercicios: 'Ejercicios propios', cardio: 'Cardio',
  pesos: 'Peso', medidas: 'Medidas', agua: 'Agua', sueno: 'Sueño', pasos: 'Pasos', animo: 'Energía y ánimo', suplementos: 'Suplementos', supTomas: 'Tomas',
};
const HR = 'Rutinas', HS = 'Sesiones', HX = 'Series', HA = 'Ajustes';

export function aHojas(S) {
  const h = {};
  for (const [t, cols] of Object.entries(TABLAS)) {
    const ks = ['id', ...Object.keys(cols)];
    h[HOJAS[t]] = [ks, ...S[t].map((x) => ks.map((k) => x[k]))];
  }
  h[HR] = [['id', 'nombre', 'color', 'dias', 'demo', 'ejercicio', 'nombreEjercicio', 'series', 'min', 'max', 'descanso', 'notas'],
    ...S.rutinas.flatMap((r) => (r.items.length ? r.items : [{}]).map((i) => [r.id, r.nombre, r.color, r.dias.join(' '), r.demo, i.ej, i.ej && ejercicio(S, i.ej).nombre, i.series, i.min, i.max, i.descanso, i.notas]))];
  h[HS] = [['id', 'fecha', 'inicio', 'minutos', 'rutina', 'nombreRutina', 'color', 'sensacion', 'notas', 'demo'],
    ...S.sesiones.map((s) => [s.id, s.fecha, s.inicio, s.dur, s.rutina, s.rutinaNombre, s.color, s.sensacion, s.notas, s.demo])];
  h[HX] = [['sesion', 'fecha', 'orden', 'ejercicio', 'nombreEjercicio', 'serie', 'kg', 'reps', 'rir', 'rpe', 'tipo', 'ok', 'objSeries', 'objMin', 'objMax', 'descanso', 'notas'],
    ...S.sesiones.flatMap((s) => s.items.flatMap((i, n) => i.series.map((x, k) => [s.id, s.fecha, n + 1, i.ej, ejercicio(S, i.ej).nombre, k + 1, x.kg, x.reps, x.rir, x.rpe, x.tipo, x.ok, i.objetivo?.series, i.objetivo?.min, i.objetivo?.max, i.descanso, i.notas])))];
  h[HA] = [['clave', 'valor'], ...Object.entries(S.cfg).map(([k, v]) => [k, JSON.stringify(v)])];
  return h;
}
export const aExcel = (S) => escribir(aHojas(S));

// Las hojas presentes reemplazan esa parte de los datos; lo que no está se conserva.
export function deHojas(h, actual) {
  const x = { ...actual };
  let n = 0;
  for (const [t, nombre] of Object.entries(HOJAS)) if (h[nombre]) { x[t] = h[nombre]; n++; }
  if (h[HR]) {
    const m = new Map();
    for (const f of h[HR]) {
      const k = String(f.id || f.nombre);
      if (!m.has(k)) m.set(k, { id: f.id, nombre: f.nombre, color: f.color, dias: String(f.dias).split(/\D+/).filter(Boolean).map(Number), demo: f.demo === true, items: [] });
      if (f.ejercicio) m.get(k).items.push({ ej: f.ejercicio, series: f.series, min: f.min, max: f.max, descanso: f.descanso, notas: f.notas });
    }
    x.rutinas = [...m.values()];
    n++;
  }
  if (h[HS] && h[HX]) {
    const m = new Map(h[HS].map((f) => [String(f.id), { ...f, dur: f.minutos, rutinaNombre: f.nombreRutina, color: f.color === '' ? null : f.color, demo: f.demo === true, items: [] }]));
    for (const f of h[HX]) {
      const s = m.get(String(f.sesion));
      if (!s) continue;
      const k = Math.max(1, Math.min(200, Math.round(+f.orden) || 1)) - 1;
      const it = (s.items[k] ||= { ej: f.ejercicio, notas: f.notas, descanso: f.descanso, objetivo: f.objMax ? { series: f.objSeries, min: f.objMin, max: f.objMax } : null, series: [] });
      it.series.push(f);
    }
    for (const s of m.values()) s.items = s.items.filter(Boolean);
    x.sesiones = [...m.values()];
    n++;
  }
  if (h[HA]) {
    const cfg = {};
    for (const f of h[HA]) { try { cfg[f.clave] = JSON.parse(f.valor); } catch { /* valor ilegible: queda el predeterminado */ } }
    x.cfg = { ...actual.cfg, ...cfg };
    n++;
  }
  if (!n) throw new Error('El Excel no tiene las hojas de un backup de Al día');
  return normalizar(x);
}
export const deExcel = async (buf, actual) => deHojas(await leer(buf), actual);

const aB64 = (blob) => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => mal(r.error); r.readAsDataURL(blob); });
export async function aJSON(S, fotos) {
  const fs = await Promise.all(fotos.map(async ({ blob, ...f }) => ({ ...f, datos: await aB64(blob) })));
  return new Blob([JSON.stringify({ app: 'aldia', v: 1, exportado: new Date().toISOString(), estado: S, fotos: fs })], { type: 'application/json' });
}
export async function deJSON(txt) {
  let x;
  try { x = JSON.parse(txt); } catch { throw new Error('El archivo no es un JSON válido'); }
  if (x?.app !== 'aldia' || !x.estado) throw new Error('El archivo no es un backup de Al día');
  const fotos = [];
  for (const f of Array.isArray(x.fotos) ? x.fotos : []) {
    if (!/^data:image\/(jpeg|png|webp);base64,/.test(f.datos || '') || !/^\d{4}-\d\d-\d\d$/.test(f.fecha || '') || !['frente', 'perfil', 'espalda'].includes(f.pose)) continue;
    fotos.push({ id: String(f.id).replace(/[^\w-]/g, ''), fecha: f.fecha, pose: f.pose, blob: await (await fetch(f.datos)).blob() });
  }
  return { estado: normalizar(x.estado), fotos };
}

// En el celular abre "Compartir" (Archivos, iCloud Drive, mail); si no se puede, lo descarga. false = cancelado.
export async function entregar(blob, nombre) {
  const f = new File([blob], nombre, { type: blob.type });
  if (navigator.maxTouchPoints > 1 && navigator.canShare?.({ files: [f] })) {
    try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  descargar(blob, nombre);
  return true;
}
export function descargar(blob, nombre) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
