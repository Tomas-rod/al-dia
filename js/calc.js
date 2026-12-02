// Cálculos puros sobre el estado. Sin DOM: se prueban con `node --test`.
import './avisos-calc.js';
import { sum, avg, mesDe, masMes, diasMes, masDias, lunes, diaSem, difDias, porFecha, agrupar, p2 } from './util.js';
import { ejercicio, INFERIOR, GRUPOS } from './catalogo.js';

export const { vencMes, proximos } = globalThis.AlDia;

// ═══ PLATA ═══
export const CATS = { necesidad: 'Necesidad', deseo: 'Deseo', ahorro: 'Ahorro' };
export const REGLA = { necesidad: 0.5, deseo: 0.3, ahorro: 0.2 };

// Los cobros de Trabajo son ingresos del mes: se calculan, no se copian, así no se desfasan.
export const enPesos = (c) => Math.round(c.moneda === 'USD' ? c.monto * c.cotiz : c.monto);
const cobrosMes = (S, mes) => S.cobros.filter((c) => mesDe(c.fecha) === mes).map((c) => ({
  id: c.id, mes, concepto: `Cobro · ${c.cuenta === 'USD' ? 'Findes' : 'Días de semana'}`, dia: +c.fecha.slice(8), monto: enPesos(c), sueldo: true, cobro: c,
}));

export function plataMes(S, mes) {
  const de = (t) => S[t].filter((x) => x.mes === mes);
  const ingresos = [...de('ingresos'), ...cobrosMes(S, mes)], fijos = de('fijos'), subs = de('subs');
  const sueldo = sum(ingresos.filter((x) => x.sueldo), (x) => x.monto);
  const ahorros = de('ahorros').map((x) => ({ ...x, monto: Math.round((sueldo * x.pct) / 100) }));
  const gastos = S.gastos.filter((g) => mesDe(g.fecha) === mes);
  const t = {
    totIngresos: sum(ingresos, (x) => x.monto), totAhorro: sum(ahorros, (x) => x.monto),
    totFijos: sum(fijos, (x) => x.monto), totSubs: sum(subs, (x) => x.monto), gastado: sum(gastos, (x) => x.monto),
  };
  t.comprometido = t.totAhorro + t.totFijos + t.totSubs;
  t.libre = t.totIngresos - t.comprometido;
  t.resta = t.libre - t.gastado;
  const cats = {};
  for (const k of Object.keys(CATS)) {
    cats[k] = { gastado: sum(gastos.filter((g) => g.cat === k), (g) => g.monto), presupuesto: Math.max(0, Math.round(t.libre * REGLA[k])) };
  }
  // Ahorro real = lo que marqué como separado + gastos diarios de categoría Ahorro.
  const ahorroReal = sum(ahorros.filter((x) => x.hecho), (x) => x.monto) + cats.ahorro.gastado;
  const ahorroPlan = t.totAhorro + cats.ahorro.presupuesto;
  // Gastos del mes = fijos + suscripciones + gastos diarios que no son ahorro.
  const egresos = t.totFijos + t.totSubs + cats.necesidad.gastado + cats.deseo.gastado;
  const vacio = !ingresos.length && !ahorros.length && !fijos.length && !subs.length;
  return { mes, ingresos, ahorros, fijos, subs, gastos, sueldo, cats, ahorroReal, ahorroPlan, egresos, vacio, ...t };
}

// Lo ya ahorrado se carga a mano; desde ahí se suma lo que se separa cada mes (base = lo separado al momento de cargarlo).
export function ahorroSeparado(S) {
  const P = { ...S };
  for (const t of ['ingresos', 'ahorros', 'fijos', 'subs', 'gastos', 'cobros']) P[t] = S[t].filter((x) => !x.demo);
  return sum([...new Set([...P.ahorros.map((x) => x.mes), ...P.gastos.map((g) => mesDe(g.fecha))])], (m) => plataMes(P, m).ahorroReal);
}
export function ahorroTotal(S, dolar) {
  const { ars, usd, base } = S.cfg.ahorro, pesos = ars + ahorroSeparado(S) - base;
  return { pesos, usd, usdEnPesos: usd * dolar, total: pesos + usd * dolar };
}

export function porDia(S, hoy) {
  const mes = mesDe(hoy), p = plataMes(S, mes), dias = diasMes(mes) - +hoy.slice(8) + 1;
  return { resta: p.resta, dias, porDia: Math.max(0, Math.floor(p.resta / dias)), vacio: p.vacio };
}

export function anual(S, anio) {
  const meses = Array.from({ length: 12 }, (_, i) => plataMes(S, `${anio}-${p2(i + 1)}`));
  return { meses, ingresos: sum(meses, (m) => m.totIngresos), gastos: sum(meses, (m) => m.egresos), ahorrado: sum(meses, (m) => m.ahorroReal) };
}

export function copiarMesAnterior(S, mes, uid) {
  const prev = masMes(mes, -1);
  let n = 0;
  for (const t of ['ingresos', 'ahorros', 'fijos', 'subs']) {
    const ya = S[t].filter((x) => x.mes === mes);
    for (const x of S[t].filter((y) => y.mes === prev)) {
      if (ya.some((y) => y.concepto === x.concepto && y.dia === x.dia)) continue;
      const c = { ...x, id: uid(), mes };
      if ('pagado' in c) c.pagado = false;
      if ('hecho' in c) c.hecho = false;
      S[t].push(c); n++;
    }
  }
  return n;
}

// ═══ TRABAJO ═══
export const TURNOS = {
  dia: { t: 'Día', moneda: 'ARS' }, noche: { t: 'Viernes a la noche', moneda: 'USD' }, sabado: { t: 'Sábado', moneda: 'USD' }, domingo: { t: 'Domingo', moneda: 'USD' },
};
export const turnosDe = (f) => ({ 5: ['dia', 'noche'], 6: ['sabado'], 7: ['domingo'] })[diaSem(f)] || ['dia'];
// Un cobro en otra moneda se pasa a la de la cuenta que paga con su cotización.
export const valorCobro = (c) => (c.moneda === c.cuenta ? c.monto : !c.cotiz ? 0 : c.cuenta === 'ARS' ? c.monto * c.cotiz : c.monto / c.cotiz);
export function trabajoTotal(S) {
  const de = (m, inicial) => {
    const xs = S.trabajo.filter((x) => x.moneda === m), trabajado = sum(xs, (x) => x.monto), cobrado = sum(S.cobros.filter((c) => c.cuenta === m), valorCobro);
    return { dias: xs.length, inicial, trabajado, cobrado, falta: inicial + trabajado - cobrado };
  };
  return { ARS: de('ARS', S.cfg.trabajo.saldoArs), USD: de('USD', S.cfg.trabajo.saldoUsd) };
}

// ═══ ENTRENO ═══
export const epley = (kg, reps) => (!kg || !reps ? 0 : reps === 1 ? kg : kg * (1 + reps / 30));
export const cuenta = (s) => s.ok && s.tipo !== 'calentamiento' && s.reps > 0;
export const volSerie = (s) => (s.kg || 0) * (s.reps || 0);
export const volItem = (it) => sum(it.series.filter(cuenta), volSerie);
export const volSesion = (s) => sum(s.items, volItem);
export const seriesSesion = (s) => sum(s.items, (it) => it.series.filter(cuenta).length);
export const ordenadas = (S) => [...S.sesiones].sort((a, b) => porFecha(a, b) || (a.inicio || 0) - (b.inicio || 0));

export function ultimaVez(S, ej, exceptoId) {
  for (const s of ordenadas(S).reverse()) {
    if (s.id === exceptoId) continue;
    const it = s.items.find((i) => i.ej === ej && i.series.some((x) => x.ok));
    if (it) return { fecha: s.fecha, series: it.series.filter((x) => x.ok), objetivo: it.objetivo };
  }
  return null;
}

// Récords acumulados de un ejercicio: peso, 1RM estimado y repeticiones por peso.
export const recVacio = () => ({ kg: 0, rm: 0, reps: {}, n: 0 });
export function aplicarSerie(rec, s) {
  const pr = [];
  if (!cuenta(s)) return pr;
  const kg = s.kg || 0, rm = epley(kg, s.reps);
  if (rec.n) {
    if (kg > rec.kg) pr.push({ t: 'peso', v: kg });
    if (rm > rec.rm + 0.05) pr.push({ t: 'rm', v: rm });
    const mejor = Math.max(0, ...Object.entries(rec.reps).filter(([k]) => +k >= kg).map(([, r]) => r));
    if (rec.reps[kg] != null && s.reps > mejor) pr.push({ t: 'reps', v: s.reps, kg });
  }
  rec.kg = Math.max(rec.kg, kg);
  rec.rm = Math.max(rec.rm, rm);
  rec.reps[kg] = Math.max(rec.reps[kg] || 0, s.reps);
  rec.n++;
  return pr;
}
export function records(S, ej) {
  const rec = recVacio();
  for (const s of ordenadas(S)) for (const it of s.items) if (it.ej === ej) it.series.forEach((x) => aplicarSerie(rec, x));
  return rec;
}
// Récords logrados en una sesión (guardada o en curso): el mejor de cada tipo por ejercicio.
export function prsSesion(S, ses) {
  const out = [];
  const previas = { ...S, sesiones: S.sesiones.filter((s) => s.id !== ses.id && (s.fecha < ses.fecha || (s.fecha === ses.fecha && (s.inicio || 0) < (ses.inicio || 0)))) };
  for (const ej of new Set(ses.items.map((i) => i.ej))) {
    const rec = records(previas, ej);
    if (!rec.n) continue;
    const mej = {};
    for (const it of ses.items) if (it.ej === ej) for (const s of it.series) for (const p of aplicarSerie(rec, s)) mej[p.t] = p;
    out.push(...Object.values(mej).map((p) => ({ ...p, ej })));
  }
  return out;
}

export function progresion(S, ej) {
  const out = [];
  for (const s of ordenadas(S)) {
    const ser = s.items.filter((i) => i.ej === ej).flatMap((i) => i.series).filter(cuenta);
    if (!ser.length) continue;
    out.push({ fecha: s.fecha, kg: Math.max(...ser.map((x) => x.kg || 0)), rm: Math.max(...ser.map((x) => epley(x.kg, x.reps))), vol: sum(ser, volSerie), reps: Math.max(...ser.map((x) => x.reps)) });
  }
  return out;
}

// Sobrecarga progresiva: todas las series en el tope del rango ⇒ subir peso.
export function sugerencia(S, ej, objetivo) {
  const u = ultimaVez(S, ej), o = objetivo || u?.objetivo;
  if (!u || !o?.max) return null;
  const ef = u.series.filter((s) => s.tipo === 'efectiva' || s.tipo === 'fallo');
  if (ef.length < (o.series || 1) || !ef.every((s) => s.reps >= o.max)) return null;
  const kg = Math.max(...ef.map((s) => s.kg || 0));
  if (!kg) return null; // peso corporal: no hay carga que subir
  const inc = INFERIOR.includes(ejercicio(S, ej).grupo) ? 5 : 2.5;
  return { desde: kg, hasta: kg + inc, inc };
}

export const MIN_SERIES = 6; // series efectivas semanales: por debajo se avisa
export function volumenSemanal(S, lun) {
  const fin = masDias(lun, 6), v = Object.fromEntries(GRUPOS.map((g) => [g.id, 0]));
  for (const s of S.sesiones) if (s.fecha >= lun && s.fecha <= fin) for (const it of s.items) {
    const g = ejercicio(S, it.ej).grupo;
    if (g in v) v[g] += it.series.filter(cuenta).length;
  }
  return v;
}

export function racha(S, hoy) {
  const meta = Math.max(1, S.cfg.metaSemanal), porSem = agrupar(S.sesiones, (s) => lunes(s.fecha));
  const ok = (l) => (porSem[l]?.length || 0) >= meta;
  const lun = lunes(hoy);
  let actual = ok(lun) ? 1 : 0;
  for (let l = masDias(lun, -7); ok(l); l = masDias(l, -7)) actual++;
  let record = 0, run = 0, prev = null;
  for (const l of Object.keys(porSem).filter(ok).sort()) {
    run = prev && difDias(prev, l) === 7 ? run + 1 : 1;
    prev = l;
    record = Math.max(record, run);
  }
  return { actual, record, semana: porSem[lun]?.length || 0, meta };
}

export function asistencia(S, mes, hoy) {
  const ses = S.sesiones.filter((s) => mesDe(s.fecha) === mes);
  const ult = mes === mesDe(hoy) ? +hoy.slice(8) : mes < mesDe(hoy) ? diasMes(mes) : 0;
  const dias = new Set(S.rutinas.flatMap((r) => r.dias));
  let plan = 0;
  for (let d = 1; d <= ult; d++) {
    const f = `${mes}-${p2(d)}`;
    if (f === hoy && !ses.some((s) => s.fecha === hoy)) continue; // hoy todavía puede entrenar
    if (dias.has(diaSem(f))) plan++;
  }
  if (!dias.size) plan = Math.round((ult / 7) * S.cfg.metaSemanal);
  const hechos = new Set(ses.map((s) => s.fecha)).size;
  return { n: ses.length, horas: sum(ses, (s) => s.dur) / 60, plan, pct: plan ? Math.min(100, Math.round((hechos / plan) * 100)) : null };
}

export const rutinaDe = (S, f) => S.rutinas.find((r) => r.dias.includes(diaSem(f)));
export const ritmo = (c) => {
  if (!c.km || !c.min) return null;
  if (c.tipo === 'bici') return `${(c.km / (c.min / 60)).toLocaleString('es-AR', { maximumFractionDigits: 1 })} km/h`;
  const seg = Math.round((c.min * 60) / (c.tipo === 'natacion' ? c.km * 10 : c.km));
  return `${Math.floor(seg / 60)}:${p2(seg % 60)} ${c.tipo === 'natacion' ? 'min/100 m' : 'min/km'}`;
};

// ═══ SALUD ═══
export const horasSueno = (x) => ((globalThis.AlDia.minutos(x.levantarse) - globalThis.AlDia.minutos(x.acostarse) + 1440) % 1440) / 60;
export const aguaDia = (S, f) => sum(S.agua.filter((x) => x.fecha === f), (x) => x.ml);
export const delDia = (S, t, f) => S[t].find((x) => x.fecha === f);

export function pesoSemanal(S) {
  return Object.entries(agrupar(S.pesos, (x) => lunes(x.fecha))).sort(([a], [b]) => (a < b ? -1 : 1)).map(([sem, xs]) => ({ sem, kg: avg(xs, (x) => x.kg) }));
}
export function mensual(filas, campo) {
  const v = filas.filter((x) => x[campo] != null && x[campo] !== '');
  return Object.entries(agrupar(v, (x) => mesDe(x.fecha))).sort(([a], [b]) => (a < b ? -1 : 1)).map(([mes, xs]) => ({ mes, v: avg(xs, (x) => x[campo]) }));
}
export function progresoPeso(S) {
  const p = [...S.pesos].sort(porFecha), obj = S.cfg.pesoObjetivo;
  if (!p.length || !obj) return null;
  const ini = p[0].kg, act = pesoSemanal(S).at(-1).kg, total = obj - ini;
  const pct = Math.abs(total) < 0.05 ? (Math.abs(act - obj) < 0.5 ? 100 : 0) : Math.max(0, Math.min(100, ((act - ini) / total) * 100));
  return { ini, act, obj, pct, falta: obj - act };
}

export function resumen(S, desde, hasta) {
  const en = (t) => S[t].filter((x) => x.fecha >= desde && x.fecha <= hasta);
  const ses = en('sesiones'), su = en('sueno'), pa = en('pasos'), pe = en('pesos').sort(porFecha), an = en('animo');
  const agua = Object.values(agrupar(en('agua'), (x) => x.fecha)).map((xs) => sum(xs, (x) => x.ml));
  // Variación de peso: promedio del período contra el promedio de los 7 registros previos (o el primero del período).
  const prev = S.pesos.filter((x) => x.fecha < desde).sort(porFecha).slice(-7);
  let dPeso = null;
  if (pe.length && prev.length) dPeso = avg(pe, (x) => x.kg) - avg(prev, (x) => x.kg);
  else if (pe.length > 1) dPeso = pe.at(-1).kg - pe[0].kg;
  return {
    entrenos: ses.length, horas: sum(ses, (s) => s.dur) / 60, volumen: sum(ses, volSesion), cardio: sum(en('cardio'), (c) => c.min),
    sueno: avg(su, horasSueno), agua: avg(agua), pasos: avg(pa, (x) => x.pasos), energia: avg(an, (x) => x.energia), animo: avg(an, (x) => x.animo),
    peso: avg(pe, (x) => x.kg), dPeso,
  };
}

// Rendimiento de una sesión: volumen respecto del promedio de su misma rutina (100 = lo habitual).
export function rendimientos(S) {
  const g = agrupar(S.sesiones.filter((s) => volSesion(s) > 0), (s) => s.rutina || 'libre');
  return Object.values(g).flatMap((xs) => { const m = avg(xs, volSesion); return xs.map((s) => ({ fecha: s.fecha, v: (volSesion(s) / m) * 100 })); }).sort(porFecha);
}
export function pearson(ps) {
  if (ps.length < 3) return null;
  const mx = avg(ps, (p) => p.x), my = avg(ps, (p) => p.y);
  const c = sum(ps, (p) => (p.x - mx) * (p.y - my)), a = sum(ps, (p) => (p.x - mx) ** 2), b = sum(ps, (p) => (p.y - my) ** 2);
  return a && b ? c / Math.sqrt(a * b) : null;
}
