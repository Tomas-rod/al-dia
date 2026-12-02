// Datos de ejemplo. Todo lo generado lleva demo:true para poder borrarlo sin tocar lo propio.
import { uid, hoy, masDias, lunes, diaSem, mesDe, masMes, diasMes, fechaEnMes, p2, fecha } from './util.js';
import { PLANTILLAS, INFERIOR, ejercicio } from './catalogo.js';

const TABLAS_DEMO = ['ingresos', 'ahorros', 'fijos', 'subs', 'gastos', 'ejercicios', 'cardio', 'pesos', 'medidas', 'agua', 'sueno', 'pasos', 'animo', 'suplementos', 'supTomas', 'rutinas', 'sesiones'];
const GASTOS = [['Supermercado', 'necesidad', 38000, 92000], ['Verdulería', 'necesidad', 9000, 19000], ['Nafta', 'necesidad', 32000, 48000], ['Farmacia', 'necesidad', 8000, 26000], ['SUBE', 'necesidad', 5000, 10000], ['Carnicería', 'necesidad', 18000, 36000], ['Café', 'deseo', 4500, 8500], ['Salida a cenar', 'deseo', 28000, 55000], ['Delivery', 'deseo', 14000, 24000], ['Ropa', 'deseo', 35000, 60000], ['Cine', 'deseo', 12000, 18000], ['Plazo fijo', 'ahorro', 60000, 90000]];

export function cargarDemo(S, h = hoy()) {
  let sem = 20261;
  const azar = () => { sem = (sem * 1664525 + 1013904223) >>> 0; return sem / 4294967296; };
  const entre = (a, b) => a + azar() * (b - a), ent = (a, b) => Math.round(entre(a, b)), red = (n, p) => Math.round(n / p) * p;
  const add = (t, o) => { const x = { id: uid(), ...o, demo: true }; S[t].push(x); return x; };
  const mesH = mesDe(h);

  // Plata: de octubre (el último) hasta este mes, con los mismos importes.
  let oct = `${h.slice(0, 4)}-10`;
  if (oct > mesH) oct = `${+h.slice(0, 4) - 1}-10`;
  for (let m = oct; m <= mesH; m = masMes(m, 1)) {
    const pago = (d) => fechaEnMes(m, d) < h;
    add('ingresos', { mes: m, concepto: 'Sueldo', dia: 5, monto: 2600000, sueldo: true });
    add('ahorros', { mes: m, concepto: 'Ahorro del mes', pct: 15, hecho: pago(5) });
    for (const [c, d, n] of [['Alquiler', 5, 620000], ['Expensas', 10, 95000], ['Servicios', 12, 78000], ['Cuota del auto', 15, 310000], ['Cuota del gimnasio', 8, 45000]]) add('fijos', { mes: m, concepto: c, dia: d, monto: n, pagado: pago(d) });
    for (const [c, d, n] of [['Netflix', 12, 12000], ['Spotify', 15, 6500], ['Disney+', 20, 9500], ['iCloud', 22, 2800]]) add('subs', { mes: m, concepto: c, dia: d, monto: n, pagado: pago(d) });
    const ult = m === mesH ? +h.slice(8) : diasMes(m);
    if (m === oct) for (const [d, c, cat, n] of [[2, 'Farmacia', 'necesidad', 18400], [3, 'Nafta', 'necesidad', 42000], [4, 'Supermercado', 'necesidad', 48500], [5, 'Salida con amigos', 'deseo', 32000], [6, 'Fondo vacaciones', 'ahorro', 25000]]) if (d <= ult) add('gastos', { fecha: `${m}-${p2(d)}`, concepto: c, cat, monto: n });
    for (let d = m === oct ? 7 : 1; d <= ult; d++) {
      const n = azar() < 0.6 ? 1 : 0;
      for (let k = 0; k < n; k++) { const [c, cat, a, b] = GASTOS[Math.floor(azar() * GASTOS.length)]; add('gastos', { fecha: `${m}-${p2(d)}`, concepto: c, cat, monto: red(entre(a, b), 500) }); }
    }
  }

  // Rutina PPL y tres semanas completas de sesiones, más lo que va de esta.
  const BASE_KG = { 'press-banca': 60, 'press-incl-manc': 20, 'press-hombro-manc': 16, 'lat-manc': 8, 'triceps-polea': 25, 'triceps-copa': 16, 'remo-barra': 55, jalon: 50, 'remo-polea': 47.5, 'face-pull': 20, 'curl-barra': 25, 'curl-martillo': 12, sentadilla: 80, rdl: 70, prensa: 140, 'curl-femoral': 35, 'hip-thrust': 80, 'gemelo-pie': 60, 'elev-piernas': 0 };
  const rut = PLANTILLAS.find((p) => p.id === 'ppl').rutinas.map((r, i) => add('rutinas', { nombre: r.nombre, color: i, dias: [...r.dias], items: r.items.map((x) => ({ ...x })) }));
  const kg = { ...BASE_KG }, rep = {};
  const ini = masDias(lunes(h), -21);
  for (let f = ini; f < h; f = masDias(f, 1)) {
    const r = rut.find((x) => x.dias.includes(diaSem(f)));
    if (!r || (diaSem(f) === 6 && azar() < 0.5)) continue;
    const t = fecha(f);
    t.setHours(18, ent(0, 40));
    add('sesiones', {
      fecha: f, inicio: t.getTime(), dur: ent(52, 78), rutina: r.id, rutinaNombre: r.nombre, color: r.color, sensacion: ent(3, 5), notas: '',
      items: r.items.map((i) => {
        // Progresión doble: suben las repeticiones y, al llegar al tope, sube el peso.
        rep[i.ej] = rep[i.ej] == null ? i.max - 2 : rep[i.ej] + (azar() < 0.75 ? 1 : 0);
        if (rep[i.ej] > i.max) { rep[i.ej] = i.min + 1; if (kg[i.ej]) kg[i.ej] += INFERIOR.includes(ejercicio(S, i.ej).grupo) ? 5 : 2.5; }
        const tope = rep[i.ej] >= i.max, baja = azar() < 0.4 ? 1 : 0;
        return { ej: i.ej, notas: '', descanso: i.descanso, objetivo: { series: i.series, min: i.min, max: i.max }, series: Array.from({ length: i.series }, (_, n) => ({ kg: kg[i.ej], reps: tope ? i.max : Math.max(i.min, rep[i.ej] - (n === i.series - 1 ? baja : 0)), rir: Math.max(0, 3 - n), rpe: null, tipo: 'efectiva', ok: true })) };
      }),
    });
  }
  for (const [d, tipo, min, km] of [[-19, 'correr', 28, 5], [-15, 'futbol', 60, null], [-12, 'bici', 45, 16], [-8, 'correr', 30, 5.6], [-5, 'caminata', 50, 4.5], [-1, 'correr', 27, 5.2]]) add('cardio', { fecha: masDias(h, d), tipo, min, km, kcal: null, sensacion: ent(3, 5) });

  // Peso y hábitos de los últimos 30 días.
  const cre = add('suplementos', { nombre: 'Creatina' }), pro = add('suplementos', { nombre: 'Proteína' });
  for (let i = 29; i >= 0; i--) {
    const f = masDias(h, -i), hoyMismo = i === 0;
    if (azar() < 0.85 || hoyMismo) add('pesos', { fecha: f, kg: Math.round((82.6 - (29 - i) * 0.05 + entre(-0.5, 0.5)) * 10) / 10 });
    const largo = ent(375, 500), acost = (22 * 60 + 40 + ent(0, 80)) % 1440, lev = (acost + largo) % 1440;
    add('sueno', { fecha: f, acostarse: `${p2(Math.floor(acost / 60))}:${p2(acost % 60)}`, levantarse: `${p2(Math.floor(lev / 60))}:${p2(lev % 60)}`, calidad: largo > 450 ? ent(4, 5) : largo > 410 ? ent(3, 4) : ent(2, 3) });
    for (let n = hoyMismo ? 2 : ent(4, 6); n > 0; n--) add('agua', { fecha: f, ml: azar() < 0.4 ? 250 : 500 });
    add('pasos', { fecha: f, pasos: hoyMismo ? 3200 : ent(5200, 11800) });
    if (hoyMismo) continue;
    const e = Math.max(1, Math.min(5, Math.round((largo - 330) / 42 + entre(-0.8, 0.8))));
    add('animo', { fecha: f, energia: e, animo: Math.max(1, Math.min(5, e + ent(-1, 1))) });
    add('supTomas', { fecha: f, sup: cre.id });
    if (azar() < 0.7) add('supTomas', { fecha: f, sup: pro.id });
  }
  [[-60, 88.5, 101, 102, 35.5, 57, 37.5, 39, 20.5], [-30, 87.4, 100.5, 102.4, 35.8, 57.3, 37.6, 38.9, 19.8], [-1, 86.2, 100, 103, 36.2, 57.8, 37.8, 38.8, 19]].forEach(([d, cintura, cadera, pecho, brazo, muslo, gemelo, cuello, grasa]) => add('medidas', { fecha: masDias(h, d), cintura, cadera, pecho, brazo, muslo, gemelo, cuello, grasa }));
  if (!S.cfg.pesoObjetivo) { S.cfg.pesoObjetivo = 78; S.cfg.objetivoDemo = true; }
  S.cfg.demo = true;
}
export function borrarDemo(S) {
  for (const t of TABLAS_DEMO) S[t] = S[t].filter((x) => !x.demo);
  if (S.cfg.objetivoDemo && S.cfg.pesoObjetivo === 78) S.cfg.pesoObjetivo = null;
  delete S.cfg.objetivoDemo;
  delete S.cfg.demo;
}
