// Forma del estado y normalización de datos importados (JSON o Excel). Sin DOM.
import { uid, p2 } from './util.js';
import { GRUPOS, EQUIPOS, CARDIO, TIPOS } from './catalogo.js';

// s texto · n número · o número opcional · b sí/no · f fecha · m mes · h hora
export const TABLAS = {
  ingresos: { mes: 'm', concepto: 's', dia: 'n', monto: 'n', sueldo: 'b', demo: 'b' },
  ahorros: { mes: 'm', concepto: 's', pct: 'n', hecho: 'b', demo: 'b' },
  fijos: { mes: 'm', concepto: 's', dia: 'n', monto: 'n', pagado: 'b', demo: 'b' },
  subs: { mes: 'm', concepto: 's', dia: 'n', monto: 'n', pagado: 'b', demo: 'b' },
  gastos: { fecha: 'f', concepto: 's', cat: 's', monto: 'n', demo: 'b' },
  trabajo: { fecha: 'f', turno: 's', monto: 'n', moneda: 's', nota: 's', demo: 'b' },
  cobros: { fecha: 'f', monto: 'n', moneda: 's', cuenta: 's', cotiz: 'n', nota: 's', demo: 'b' },
  ejercicios: { nombre: 's', grupo: 's', equipo: 's', demo: 'b' },
  cardio: { fecha: 'f', tipo: 's', min: 'n', km: 'o', kcal: 'o', sensacion: 'o', demo: 'b' },
  pesos: { fecha: 'f', kg: 'n', demo: 'b' },
  medidas: { fecha: 'f', cintura: 'o', cadera: 'o', pecho: 'o', brazo: 'o', muslo: 'o', gemelo: 'o', cuello: 'o', grasa: 'o', demo: 'b' },
  agua: { fecha: 'f', ml: 'n', demo: 'b' },
  sueno: { fecha: 'f', acostarse: 'h', levantarse: 'h', calidad: 'n', demo: 'b' },
  pasos: { fecha: 'f', pasos: 'n', demo: 'b' },
  animo: { fecha: 'f', energia: 'n', animo: 'n', demo: 'b' },
  suplementos: { nombre: 's', demo: 'b' },
  supTomas: { fecha: 'f', sup: 's', demo: 'b' },
};

export const inicial = () => ({
  v: 1,
  cfg: {
    tema: 'dark', metaAgua: 2500, metaPasos: 8000, metaSueno: 8, metaSemanal: 4, pesoObjetivo: null, esfuerzo: 'RIR', bienvenida: false, bloqueo: 15, ultimoBackup: '',
    trabajo: { jornal: 0, finde: 0, saldoArs: 0, saldoUsd: 0 },
    ahorro: { ars: 0, usd: 0, base: 0 },
    dolar: { casa: 'blue', lado: 'compra', compra: 0, venta: 0, de: '', act: '' },
    avisos: {
      venc: { on: true, hora: '10:00' }, entreno: { on: true, hora: '18:00' },
      agua: { on: false, cada: 2, desde: '09:00', hasta: '21:00' }, peso: { on: true, hora: '08:00', dia: 1 },
    },
  },
  ...Object.fromEntries(Object.keys(TABLAS).map((t) => [t, []])),
  rutinas: [], sesiones: [], enCurso: null,
});

// Excel guarda fechas y horas como número: se aceptan ambos formatos.
const deSerie = (n) => { const d = new Date(Math.round((n - 25569) * 864e5)); return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`; };
const aNum = (v) => { const n = typeof v === 'number' ? v : Number(String(v ?? '').trim().replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
const esNum = (v) => v !== '' && v != null && typeof v !== 'boolean' && Number.isFinite(aNum(v));
const CONV = {
  s: (v) => String(v ?? '').slice(0, 500),
  n: (v) => aNum(v) || 0,
  o: (v) => (esNum(v) ? aNum(v) : null),
  b: (v) => v === true || v === 1 || /^(true|verdadero|s[ií]|1|x)$/i.test(String(v ?? '').trim()),
  f: (v) => {
    if (esNum(v) && aNum(v) > 20000) return deSerie(aNum(v));
    let t = String(v ?? '').trim();
    const ar = t.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
    if (ar) t = `${ar[3]}-${p2(ar[2])}-${p2(ar[1])}`;
    const m = t.match(/^(\d{4})-(\d\d)-(\d\d)/);
    return m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31 ? m[0] : null;
  },
  m: (v) => {
    if (esNum(v) && aNum(v) > 20000) return deSerie(aNum(v)).slice(0, 7);
    const m = String(v ?? '').match(/^(\d{4})-(\d\d)/);
    return m && +m[2] >= 1 && +m[2] <= 12 ? m[0] : null;
  },
  h: (v) => {
    if (typeof v === 'number' && v >= 0 && v < 1) { const t = Math.round(v * 1440); return `${p2(Math.floor(t / 60))}:${p2(t % 60)}`; }
    const m = String(v ?? '').match(/^(\d{1,2}):(\d\d)/);
    return m ? `${p2(Math.min(23, +m[1]))}:${m[2]}` : '00:00';
  },
};
const id = (v) => String(v ?? '').replace(/[^\w-]/g, '').slice(0, 60) || uid();
const enLista = (v, obj, def) => (Object.hasOwn(obj, v) ? v : def);
const arr = (v) => (Array.isArray(v) ? v : []);
const acot = (n, a, b) => Math.min(b, Math.max(a, n));
const op = CONV.o;

function fila(t, x) {
  const r = { id: id(x.id) };
  for (const [k, tipo] of Object.entries(TABLAS[t])) {
    const v = CONV[tipo](x[k]);
    if (v === null && tipo !== 'o') return null; // fila sin fecha o mes válidos
    if (k === 'demo' && !v) continue;
    r[k] = v;
  }
  if (t === 'gastos') r.cat = enLista(r.cat.toLowerCase(), { necesidad: 1, deseo: 1, ahorro: 1 }, 'necesidad');
  if (t === 'trabajo') { r.turno = enLista(r.turno, { dia: 1, noche: 1, sabado: 1, domingo: 1 }, 'dia'); r.moneda = enLista(r.moneda, { ARS: 1, USD: 1 }, 'ARS'); }
  if (t === 'cobros') { r.moneda = enLista(r.moneda, { ARS: 1, USD: 1 }, 'ARS'); r.cuenta = enLista(r.cuenta, { ARS: 1, USD: 1 }, r.moneda); }
  if (t === 'cardio') r.tipo = enLista(r.tipo, CARDIO, 'correr');
  if (t === 'ejercicios') { r.grupo = GRUPOS.some((g) => g.id === r.grupo) ? r.grupo : 'core'; r.equipo = enLista(r.equipo, EQUIPOS, 'corporal'); }
  if ('dia' in r) r.dia = acot(Math.round(r.dia) || 1, 1, 31);
  for (const k of ['calidad', 'energia', 'animo']) if (k in r) r[k] = acot(Math.round(r[k]) || 3, 1, 5);
  return r;
}

const objetivo = (o) => ({ series: CONV.n(o?.series) || 3, min: CONV.n(o?.min) || 8, max: CONV.n(o?.max) || 12 });
export function normItemRutina(i) {
  return { ej: id(i.ej), ...objetivo(i), descanso: CONV.n(i.descanso) || 90, notas: CONV.s(i.notas) };
}
export function normRutina(r) {
  const o = { id: id(r.id), nombre: CONV.s(r.nombre) || 'Rutina', color: acot(Math.round(CONV.n(r.color)), 0, 5), dias: arr(r.dias).map(Number).filter((d) => d >= 1 && d <= 7), items: arr(r.items).map(normItemRutina) };
  return r.demo ? { ...o, demo: true } : o;
}
export function normSesion(s) {
  const f = CONV.f(s.fecha);
  if (!f) return null;
  const o = {
    id: id(s.id), fecha: f, inicio: CONV.n(s.inicio), dur: CONV.n(s.dur), rutina: s.rutina ? id(s.rutina) : '', rutinaNombre: CONV.s(s.rutinaNombre) || 'Libre',
    color: s.color == null ? null : acot(Math.round(CONV.n(s.color)), 0, 5), sensacion: op(s.sensacion), notas: CONV.s(s.notas),
    items: arr(s.items).map((i) => ({
      ej: id(i.ej), notas: CONV.s(i.notas), descanso: CONV.n(i.descanso) || 90, objetivo: i.objetivo ? objetivo(i.objetivo) : null,
      series: arr(i.series).map((x) => ({ kg: op(x.kg), reps: op(x.reps), rir: op(x.rir), rpe: op(x.rpe), tipo: enLista(x.tipo, TIPOS, 'efectiva'), ok: CONV.b(x.ok) })),
    })),
  };
  return s.demo ? { ...o, demo: true } : o;
}

// Mezcla sólo claves conocidas y del mismo tipo.
function mezclar(base, x) {
  if (!x || typeof x !== 'object') return base;
  const r = { ...base };
  for (const k of Object.keys(base)) {
    const v = x[k], b = base[k];
    if (v === undefined) continue;
    if (b && typeof b === 'object') r[k] = mezclar(b, v);
    else if (k === 'pesoObjetivo') r[k] = op(v) || null;
    else if (k === 'bloqueo') r[k] = esNum(v) && aNum(v) >= 0 ? aNum(v) : b;
    else if (typeof b === 'number') r[k] = esNum(v) && aNum(v) > 0 ? aNum(v) : b;
    else if (typeof v === typeof b) r[k] = typeof v === 'string' ? v.slice(0, 20) : v;
  }
  return r;
}

export function normalizar(x) {
  const S = inicial();
  if (!x || typeof x !== 'object') return S;
  S.cfg = mezclar(S.cfg, x.cfg);
  if (x.cfg?.demo) S.cfg.demo = true;
  if (x.cfg?.objetivoDemo) S.cfg.objetivoDemo = true;
  for (const t of Object.keys(TABLAS)) S[t] = arr(x[t]).map((r) => fila(t, r)).filter(Boolean);
  S.rutinas = arr(x.rutinas).map(normRutina);
  S.sesiones = arr(x.sesiones).map(normSesion).filter(Boolean);
  S.enCurso = x.enCurso ? normSesion(x.enCurso) : null;
  if (S.enCurso && x.enCurso.editando) S.enCurso.editando = true;
  return S;
}
