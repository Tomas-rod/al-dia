import { esc, money, usd, moneyCorto, hoy, mesDe, masMes, mesLargo, mesCorto, MESES, cap, diasMes, diaSem, fechaEnMes, fCorta, fRelativa, difDias, DIA2, num, uid, sum } from './util.js';
import { st, commit, render } from './store.js';
import { acciones, ic, form, guardarFila, borrarFila, toast, barra, subtabs, vacio, confirmar } from './ui.js';
import { barras } from './charts.js';
import { plataMes, anual, copiarMesAnterior, proximos, vencMes, CATS, porDia, ahorroTotal, ahorroSeparado } from './calc.js';
import { CASAS, casaDe, valorDolar, actualizarDolar } from './dolar.js';

let mes = mesDe(hoy()), anio = +hoy().slice(0, 4), filtro = '';
export const CCOL = { necesidad: 'var(--c2)', deseo: 'var(--c1)', ahorro: 'var(--c0)' };
export const chipsCat = Object.entries(CATS).map(([k, t]) => [k, t, `cat-${k}`]);
const TABS = [['presupuesto', 'Presupuesto'], ['gastos', 'Gastos'], ['calendario', 'Calendario'], ['anual', 'Tablero']];
const nomMes = (m) => MESES[+m.slice(5) - 1];

export function vistaPlata(sub = 'presupuesto') {
  const V = { presupuesto, gastos, calendario, anual: tablero };
  if (!V[sub]) sub = 'presupuesto';
  return `${subtabs('plata', TABS, sub)}${V[sub]()}`;
}

// ── Piezas de la planilla ──
function selectorMes() {
  const S = st.S, act = mesDe(hoy()), con = ['ingresos', 'fijos', 'subs', 'ahorros'].flatMap((t) => S[t].map((x) => x.mes)).concat([...S.gastos, ...S.cobros].map((g) => mesDe(g.fecha)), mes, masMes(act, -2)).sort();
  let ops = '';
  for (let m = con[0], fin = [con.at(-1), masMes(act, 3)].sort()[1]; m <= fin; m = masMes(m, 1)) ops += `<option value="${m}"${m === mes ? ' selected' : ''}>${cap(nomMes(m))}${m.slice(0, 4) === act.slice(0, 4) ? '' : ` ${m.slice(0, 4)}`}</option>`;
  return `<span class="pill sel"><i aria-hidden="true">Mes:</i><select data-c="pl-mes" aria-label="Mes">${ops}</select></span>`;
}
const cab = (t, sub, der) => `<header class="cab"><div><h2>${t}</h2><p>${sub}</p></div><div class="cab-d">${der}</div></header>`;
const azulejos = (xs) => `<div class="tres azul">${xs.map(([t, v, c]) => `<div class="kpi b-${c}"><span>${t}</span><b class="${v < 0 ? 'rojo' : ''}">${money(v)}</b></div>`).join('')}</div>`;

// ── a) Presupuesto ──
const LISTAS = {
  ingresos: { t: 'Ingresos <small>del mes</small>', col: 'Día', banda: 'verde', nuevo: 'Nuevo ingreso' },
  ahorros: { t: 'Primero, el ahorro', col: '% del sueldo', banda: 'azul', nuevo: 'Nuevo ahorro', marca: ['hecho', 'Separado'] },
  fijos: { t: 'Gastos fijos', col: 'Vence el día', banda: 'arena', nuevo: 'Nuevo gasto fijo', total: ['Total fijos', 'totFijos'], marca: ['pagado', 'Pagado'] },
  subs: { t: 'Suscripciones <small>· aparte</small>', col: 'Cobra el día', banda: 'vino', nuevo: 'Nueva suscripción', total: ['Total suscripciones', 'totSubs'], marca: ['pagado', 'Pagado'] },
};
function lista(p, tabla) {
  const L = LISTAS[tabla], xs = [...p[tabla]].sort((a, b) => (a.dia || 0) - (b.dia || 0));
  const check = (x) => (L.marca ? `<button class="check${x[L.marca[0]] ? ' on' : ''}" data-a="pl-marca" data-t="${tabla}" data-id="${x.id}" data-k="${L.marca[0]}" aria-pressed="${!!x[L.marca[0]]}" aria-label="${L.marca[1]}: ${esc(x.concepto)}">${ic('ok')}</button>` : '');
  return `<section class="hoja"><h3 class="banda b-${L.banda}">${L.t}</h3>
  <div class="pf pf-cab"><span>${tabla === 'subs' ? 'Servicio' : 'Concepto'}</span><span>${L.col}</span><span>Monto</span></div>
  ${xs.map((x) => `<div class="pf-l">${check(x)}<button class="pf" data-a="${x.cobro ? 'cobro' : 'pl-edit'}" data-t="${tabla}" data-id="${x.id}"><b>${esc(x.concepto)}${x.cobro?.moneda === 'USD' ? `<small>${usd(x.cobro.monto)} ${x.cobro.cotiz ? `a ${money(x.cobro.cotiz)}` : '· falta el valor del dólar'}</small>` : ''}</b><span>${tabla === 'ahorros' ? `${num(x.pct, 1)}%` : x.dia}</span><strong>${money(x.monto)}</strong></button></div>`).join('')}
  <button class="pf-mas" data-a="pl-edit" data-t="${tabla}">${ic('mas')} ${L.nuevo}</button>
  ${L.total ? `<div class="pf-tot b-${L.banda}"><span>${L.total[0]}</span><b>${money(p[L.total[1]])}</b></div>` : ''}</section>`;
}
function ahorrado() {
  const S = st.S, d = valorDolar(S), a = ahorroTotal(S, d);
  if (a.usd) setTimeout(actualizarDolar);
  const f = (t, v, det) => `<div class="pf-l"><button class="pf" data-a="pl-ahorrado"><b>${t}${det ? `<small>${det}</small>` : ''}</b><span></span><strong>${v}</strong></button></div>`;
  return `<section class="hoja"><h3 class="banda b-azul">Ya tengo ahorrado</h3>${f('En pesos', money(a.pesos))}${f('En dólares', usd(a.usd), a.usd ? (d ? `${money(a.usdEnPesos)} al ${CASAS[casaDe(S)]} de ${money(d)}` : 'sin valor del dólar') : '')}
  <button class="pf-mas" data-a="pl-ahorrado">${ic('mas')} Poner lo que tengo</button><div class="pf-tot b-azul"><span>${a.usd && !d ? 'Total sin los dólares' : 'Total ahorrado'}</span><b>${money(a.total)}</b></div></section>`;
}
const formAhorrado = () => {
  const a = ahorroTotal(st.S, 0);
  form({
    titulo: 'Ya tengo ahorrado',
    pre: '<p class="sub">Poné todo lo que tenés hoy. Desde ahí se suma solo lo que marques como separado y los gastos de categoría Ahorro. No cambia lo libre para gastar.</p>',
    campos: [
      { k: 'ars', l: 'En pesos', t: 'monto', v: Math.max(0, Math.round(a.pesos)) },
      { k: 'usd', l: 'En dólares', t: 'monto', v: a.usd },
    ],
    guardar: (o) => { commit((S) => { S.cfg.ahorro = { ars: o.ars || 0, usd: o.usd || 0, base: ahorroSeparado(S) }; }); toast('Guardado'); },
  });
};
function presupuesto() {
  const p = plataMes(st.S, mes), hayPrev = ['ingresos', 'ahorros', 'fijos', 'subs'].some((t) => st.S[t].some((x) => x.mes === masMes(mes, -1)));
  return `${cab(nomMes(mes), 'Presupuesto del mes', selectorMes())}
  ${azulejos([['Ingresos', p.totIngresos, 'verde'], ['Comprometido', p.comprometido, 'arena'], ['Libre para gastar', p.libre, 'azul']])}
  ${hayPrev ? `<button class="btn sec ancho" data-a="pl-copiar">Copiar de ${nomMes(masMes(mes, -1))}</button>` : ''}
  ${['ingresos', 'ahorros'].map((t) => lista(p, t)).join('')}${ahorrado()}${['fijos', 'subs'].map((t) => lista(p, t)).join('')}`;
}

// ── b) Gastos del día a día ──
const COMO = { necesidad: 'Necesidades', deseo: 'Deseos', ahorro: 'Ahorro' };
function comoVenis(p) {
  return `<section class="hoja"><div class="banda izq b-azul"><h3>¿Cómo venís?</h3><p>Lo que gastaste vs. lo presupuestado</p></div>${Object.entries(COMO).map(([k, nom]) => {
    const c = p.cats[k], mal = c.gastado > c.presupuesto, pct = c.presupuesto ? (c.gastado / c.presupuesto) * 100 : c.gastado ? 100 : 0;
    const txt = mal ? `¡Te pasaste ${money(c.gastado - c.presupuesto)}!` : k === 'ahorro' ? (pct >= 100 ? 'Llegaste a la meta' : 'Todavía podés sumar') : pct >= 90 ? 'Cuidado, estás al límite' : 'Vas bien';
    return `<div class="como${mal ? ' mal' : ''}" style="--b:${CCOL[k]}"><div class="entre"><b>${nom}</b><span>${money(c.gastado)} de ${money(c.presupuesto)}</span></div>${barra(pct, mal ? 'mal' : 'cat')}<small>${txt}</small></div>`;
  }).join('')}</section>`;
}
function gastos() {
  const p = plataMes(st.S, mes), xs = p.gastos.filter((g) => !filtro || g.cat === filtro).sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));
  const d = mes === mesDe(hoy()) ? porDia(st.S, hoy()) : null;
  return `${cab(nomMes(mes), 'Gastos del día a día', `<span class="pill"><b class="${p.resta < 0 ? 'rojo' : ''}">Libre: ${money(p.resta)}</b></span>${selectorMes()}`)}
  <button class="btn ancho" data-a="gasto">${ic('mas')} Cargar gasto</button>
  ${d && p.resta > 0 ? `<p class="sub centro">Podés gastar <b>${money(d.porDia)}</b> por día hasta fin de mes</p>` : ''}
  ${comoVenis(p)}
  <section class="hoja"><h3 class="banda b-arena">Cada gasto, en su categoría</h3>
  <div class="chips filtro chica">${[['', 'Todos'], ...chipsCat].map(([k, t, c]) => `<button class="chip ${c || ''}${filtro === k ? ' on' : ''}" data-a="pl-filtro" data-k="${k}"><span>${t}</span></button>`).join('')}</div>
  ${xs.length ? `<div class="pg pf-cab"><span>Día</span><span>Concepto</span><span>Categoría</span><span>Monto</span></div>${xs.map((g) => `<button class="pg" data-a="gasto" data-id="${g.id}"><span>${+g.fecha.slice(8)}</span><b>${esc(g.concepto)}</b><span><i class="etcat cat-${g.cat}">${CATS[g.cat]}</i></span><strong>${money(g.monto)}</strong></button>`).join('')}<div class="pf-tot b-arena"><span>Total gastado</span><b>${money(sum(xs, (g) => g.monto))}</b></div>` : vacio('No hay gastos cargados.')}</section>`;
}
export function formGasto(id) {
  const S = st.S, g = S.gastos.find((x) => x.id === id);
  const rec = [...new Set([...S.gastos].reverse().map((x) => x.concepto))].slice(0, 25);
  const h = hoy();
  form({
    titulo: g ? 'Editar gasto' : 'Nuevo gasto',
    campos: [
      { k: 'monto', l: 'Monto', t: 'monto', v: g?.monto, req: 1 },
      { k: 'cat', l: 'Categoría', t: 'chips', ops: chipsCat, v: g?.cat || 'necesidad' },
      { k: 'concepto', l: 'Concepto (opcional)', v: g?.concepto, ph: 'Ej.: Supermercado', lista: rec },
      { k: 'fecha', l: 'Fecha', t: 'fecha', v: g?.fecha || h },
    ],
    guardar: (o) => {
      if (!o.fecha) o.fecha = h;
      o.concepto ||= CATS[o.cat];
      guardarFila('gastos', id, o, `Gasto de ${money(o.monto)} guardado`);
    },
    borrar: g && (() => borrarFila('gastos', id)),
  });
}

// ── c) Calendario de vencimientos ──
function calendario() {
  const S = st.S, h = hoy(), vs = vencMes(S, mes), celdas = [], pri = diaSem(mes + '-01');
  const prox = mes === mesDe(h) ? proximos(S, h).filter((v) => mesDe(v.fecha) === mes || difDias(h, v.fecha) <= 15) : vs.filter((v) => !v.pagado);
  const pagos = vs.filter((v) => v.pagado), prim = prox[0]?.fecha;
  for (let i = 1; i < pri; i++) celdas.push('<div class="cd fuera"></div>');
  for (let d = 1; d <= diasMes(mes); d++) {
    const f = fechaEnMes(mes, d), del = vs.filter((v) => v.fecha === f);
    celdas.push(`<div class="cd${f === prim ? ' prim' : ''}${f === h ? ' hoy' : ''}"${f === h ? ' aria-current="date"' : ''}><b>${d}</b>${del.slice(0, 2).map((v) => `<i class="etq b-${v.tabla === 'subs' ? 'vino' : 'arena'}${v.pagado ? ' pago' : ''}">${esc(v.concepto)}</i>`).join('')}${del.length > 2 ? `<i class="etq mas">+${del.length - 2}</i>` : ''}</div>`);
  }
  while (celdas.length % 7) celdas.push('<div class="cd fuera"></div>');
  const fila = (v, i) => `<div class="pf-l pv${i === 0 && !v.pagado ? ' prim' : ''}">${v.estimado ? '<span class="check off" aria-hidden="true"></span>' : `<button class="check${v.pagado ? ' on' : ''}" data-a="pl-marca" data-t="${v.tabla}" data-id="${v.id}" data-k="pagado" aria-pressed="${!!v.pagado}" aria-label="Pagado: ${esc(v.concepto)}">${ic('ok')}</button>`}<div><span><b>${esc(v.concepto)}</b> · ${fCorta(v.fecha)}${i === 0 && !v.pagado ? ' <i class="tag primero">Vence primero</i>' : ''}</span><small class="${!v.pagado && v.fecha < h ? 'rojo' : ''}">${v.pagado ? 'Pagado' : v.fecha < h ? `Venció ${fRelativa(v.fecha)}` : `Vence ${fRelativa(v.fecha)}`}${v.estimado ? ' · estimado' : ''}</small></div><strong>${money(v.monto)}</strong></div>`;
  return `${cab('Calendario', `Vencimientos de ${nomMes(mes)}`, `<span class="pill"><b>${mes.slice(0, 4)}</b></span>${selectorMes()}`)}
  <section class="hoja"><div class="cal-h">${DIA2.slice(1).map((d) => `<span>${d}</span>`).join('')}</div><div class="cal-p">${celdas.join('')}</div></section>
  <section class="hoja"><h3 class="banda izq b-azul">Próximos vencimientos</h3>${prox.length ? `${prox.map(fila).join('')}<div class="pf-tot b-azul"><span>Falta pagar</span><b>${money(sum(prox, (v) => v.monto))}</b></div><small class="mut nota-p">Tocá el círculo para marcarlo como pagado.</small>` : vacio(vs.length ? 'Está todo pagado.' : 'No hay vencimientos cargados este mes.')}</section>
  ${pagos.length ? `<section class="hoja"><h3 class="banda izq b-verde">Pagados</h3>${pagos.map(fila).join('')}</section>` : ''}`;
}

// ── d) Tablero anual ──
function tablero() {
  const a = anual(st.S, anio), lab = a.meses.map((m) => mesCorto(m.mes)), val = (f) => a.meses.map((m) => f(m) || null), con = (m) => !m.vacio || m.gastos.length, sv = (f) => a.meses.map((m) => (con(m) ? f(m) : null));
  const enc = cab('Tablero', 'Todo el año a la vista', `<span class="pill anio"><button data-a="pl-anio" data-d="-1" aria-label="Año anterior">${ic('izq')}</button><b>${anio}</b><button data-a="pl-anio" data-d="1" aria-label="Año siguiente">${ic('der')}</button></span>`);
  if (!a.ingresos && !a.gastos) return enc + vacio(`No hay datos cargados en ${anio}.`);
  const act = mesDe(hoy()), c = (m, v) => (con(m) ? money(v) : '–');
  return `${enc}${azulejos([['Ingresos del año', a.ingresos, 'verde'], ['Gastos del año', a.gastos, 'arena'], ['Ahorrado', a.ahorrado, 'azul']])}
  <section class="hoja pad">${barras({ titulo: 'Ingresos vs. gastos', labels: lab, fmt: money, fy: moneyCorto, series: [{ nombre: 'Ingresos', color: 'var(--c2)', vals: val((m) => m.totIngresos) }, { nombre: 'Gastos', color: 'var(--c1)', vals: val((m) => m.egresos) }] })}</section>
  <section class="hoja"><h3 class="banda b-azul">Mes a mes</h3><div class="pm pf-cab"><span>Mes</span><span>Ingresos</span><span>Gastos</span><span>Saldo</span></div>${a.meses.map((m) => `<div class="pm${con(m) && m.mes <= act ? '' : ' mut'}"><b>${cap(nomMes(m.mes))}</b><span>${c(m, m.totIngresos)}</span><span>${c(m, m.egresos)}</span><span class="${con(m) && m.totIngresos < m.egresos ? 'rojo' : ''}">${c(m, m.totIngresos - m.egresos)}</span></div>`).join('')}<div class="pm tot b-azul"><b>Total</b><span>${money(a.ingresos)}</span><span>${money(a.gastos)}</span><span>${money(a.ingresos - a.gastos)}</span></div><small class="mut nota-p">Gastos = fijos + suscripciones + gastos diarios de necesidad y deseo.</small></section>
  <section class="hoja pad">${barras({ titulo: 'Gasto diario por categoría', labels: lab, fmt: money, fy: moneyCorto, series: Object.entries(CATS).map(([k, t]) => ({ nombre: t, color: CCOL[k], vals: val((m) => m.cats[k].gastado) })) })}</section>
  <section class="hoja pad">${barras({ titulo: 'Ahorro real vs. presupuestado', labels: lab, fmt: money, fy: moneyCorto, series: [{ nombre: 'Real', color: 'var(--c0)', vals: sv((m) => m.ahorroReal) }, { nombre: 'Presupuestado', color: 'var(--c-neutro)', vals: sv((m) => m.ahorroPlan) }] })}<small class="mut">Real = ahorro marcado como separado + gastos de categoría Ahorro. Presupuestado = “Primero, el ahorro” + 20% de lo libre.</small></section>`;
}

function editar(tabla, id) {
  const S = st.S, x = S[tabla].find((y) => y.id === id), L = LISTAS[tabla];
  const campos = [{ k: 'concepto', l: tabla === 'subs' ? 'Servicio' : 'Concepto', v: x?.concepto, req: 1, ph: { ingresos: 'Ej.: Sueldo', ahorros: 'Ej.: Ahorro del mes', fijos: 'Ej.: Alquiler', subs: 'Ej.: Netflix' }[tabla] }];
  if (tabla === 'ahorros') campos.push({ k: 'pct', l: '% del sueldo', t: 'dec', v: x?.pct ?? 15, req: 1 });
  else campos.push({ k: 'monto', l: 'Monto', t: 'monto', v: x?.monto, req: 1, medio: 1 }, { k: 'dia', l: tabla === 'ingresos' ? 'Día' : tabla === 'subs' ? 'Día de cobro' : 'Día de vencimiento', t: 'int', v: x?.dia || '', ph: '1 a 31', req: 1, medio: 1 });
  if (tabla === 'ingresos') campos.push({ k: 'sueldo', l: 'Es sueldo (cuenta para el % de ahorro)', t: 'switch', v: x ? x.sueldo : !plataMes(S, mes).ingresos.some((y) => y.sueldo) });
  form({
    titulo: x ? `Editar ${x.concepto}` : L.nuevo, campos,
    validar: (o) => (tabla !== 'ahorros' && (o.dia < 1 || o.dia > 31) ? 'El día tiene que estar entre 1 y 31.' : tabla === 'ahorros' && o.pct > 100 ? 'El porcentaje no puede pasar de 100.' : null),
    guardar: (o) => guardarFila(tabla, id, x ? o : { mes, ...o, ...(tabla === 'ahorros' ? { hecho: false } : tabla === 'ingresos' ? {} : { pagado: false }) }),
    borrar: x && (() => borrarFila(tabla, id)),
  });
}

acciones({
  gasto: (d) => formGasto(d.id),
  'pl-ahorrado': formAhorrado,
  'pl-mes': (d, el) => { mes = el.value; render(); },
  'pl-anio': (d) => { anio += +d.d; render(); },
  'pl-filtro': (d) => { filtro = d.k; render(); },
  'pl-edit': (d) => editar(d.t, d.id),
  'pl-marca': (d) => {
    let on;
    commit((S) => { const x = S[d.t].find((y) => y.id === d.id); on = x[d.k] = !x[d.k]; });
    toast(on ? (d.k === 'hecho' ? 'Ahorro separado' : 'Marcado como pagado') : 'Desmarcado');
  },
  'pl-copiar': async () => {
    const p = plataMes(st.S, mes);
    if (!p.vacio && !(await confirmar(`Copiar a ${mesLargo(mes)}`, 'Se agregan los conceptos del mes anterior que todavía no estén cargados. Lo que ya cargaste no se toca.', 'Copiar'))) return;
    const n = commit((S) => copiarMesAnterior(S, mes, uid));
    toast(n ? `${n} conceptos copiados` : 'No había nada nuevo para copiar');
  },
});
