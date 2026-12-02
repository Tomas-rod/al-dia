// Trabajo por día: días trabajados, cobros y lo que falta pagar, en pesos y en dólares por separado.
import { $, esc, money, usd, hoy, mesDe, masMes, mesLargo, diasMes, diaSem, fechaEnMes, fCorta, DIA2, DIAS, cap, uid } from './util.js';
import { st, commit, render } from './store.js';
import { acciones, ic, form, guardarFila, borrarFila, toast, sheet, selMes, vacio } from './ui.js';
import { trabajoTotal, turnosDe, TURNOS, valorCobro, enPesos } from './calc.js';
import { CASAS, casaDe, valorDolar, textoDolar, cuandoDolar, dolarFallo, actualizarDolar } from './dolar.js';

let mes = mesDe(hoy());
export const plata = (n, moneda) => (moneda === 'USD' ? usd(n) : money(n));
const MONEDAS = [['ARS', 'Pesos'], ['USD', 'Dólares']];
const corto = { dia: 'Día', noche: 'Noche', sabado: 'US$', domingo: 'US$' };
const sinValores = () => !st.S.cfg.trabajo.jornal && !st.S.cfg.trabajo.finde;

const resumen = (t, titulo, moneda, color) => {
  const falta = t.falta < 0;
  return `<section class="hoja"><h3 class="banda b-${color}">${titulo}</h3><div class="pf-l"><div class="pf"><b>Trabajado</b><span>${t.dias} ${t.dias === 1 ? 'día' : 'días'}</span><strong>${plata(t.trabajado, moneda)}</strong></div></div>${t.inicial ? `<div class="pf-l"><div class="pf"><b>Te debían de antes</b><span></span><strong>${plata(t.inicial, moneda)}</strong></div></div>` : ''}<div class="pf-l"><div class="pf"><b>Cobrado</b><span></span><strong>${plata(t.cobrado, moneda)}</strong></div></div><div class="pf-tot b-${color}"><span>${falta ? 'Te pagaron de más' : 'Falta pagar'}</span><b>${plata(Math.abs(t.falta), moneda)}</b></div></section>`;
};

export function vistaTrabajo() {
  setTimeout(actualizarDolar);
  const S = st.S, h = hoy(), T = trabajoTotal(S), C = S.cfg.trabajo, celdas = [];
  for (let i = 1; i < diaSem(`${mes}-01`); i++) celdas.push('<div class="cd fuera"></div>');
  for (let d = 1; d <= diasMes(mes); d++) {
    const f = fechaEnMes(mes, d), xs = S.trabajo.filter((x) => x.fecha === f);
    celdas.push(`<button class="cd${f === h ? ' hoy' : ''}" data-a="tr-dia" data-f="${f}" aria-label="${cap(DIAS[diaSem(f)])} ${d}${xs.length ? ', trabajado' : ''}"><b>${d}</b>${xs.map((x) => `<i class="etq b-${x.moneda === 'USD' ? 'verde' : 'azul'}">${corto[x.turno]}</i>`).join('')}</button>`);
  }
  while (celdas.length % 7) celdas.push('<div class="cd fuera"></div>');
  const dias = S.trabajo.filter((x) => mesDe(x.fecha) === mes).sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
  const cobros = S.cobros.filter((x) => mesDe(x.fecha) === mes).sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
  const fila = (x, a, t, det) => `<div class="pf-l"><button class="pf tr" data-a="${a}" data-id="${x.id}"><b>${t}${det ? `<small>${esc(det)}</small>` : ''}</b><span>${fCorta(x.fecha)}</span><strong>${plata(x.monto, x.moneda)}</strong></button></div>`;
  return `${sinValores() ? `<div class="aviso"><span>Poné cuánto te pagan por día.</span><button data-a="tr-valores">Cargar valores</button></div>` : ''}
  ${resumen(T.ARS, 'Días de semana', 'ARS', 'azul')}${resumen(T.USD, 'Findes', 'USD', 'verde')}
  <button class="card fila-card" data-a="tr-dolar"><span class="redondo">US$</span><span><b>Dólar ${CASAS[casaDe(S)]}${valorDolar(S) ? ` ${money(valorDolar(S))}` : ''}</b><small>${textoDolar(S)}</small>${valorDolar(S) ? `<small>${dolarFallo() ? 'No se pudo actualizar. Valor del' : 'Actualizado'} ${cuandoDolar(S)}</small>` : ''}</span>${ic('der', 'mut')}</button>
  <button class="btn ancho" data-a="cobro">${ic('mas')} Cargar cobro</button>
  ${selMes(mesLargo(mes), 'tr-mes')}
  <section class="hoja"><div class="cal-h">${DIA2.slice(1).map((d) => `<span>${d}</span>`).join('')}</div><div class="cal-p">${celdas.join('')}</div><small class="mut nota-p">Tocá un día para marcarlo como trabajado.</small></section>
  <section class="hoja"><h3 class="banda b-azul">Días trabajados</h3>${dias.length ? dias.map((x) => fila(x, 'tr-edit', TURNOS[x.turno].t, x.nota)).join('') : vacio('Ningún día marcado este mes.')}</section>
  <section class="hoja"><h3 class="banda b-verde">Cobros</h3>${cobros.length ? cobros.map((x) => fila(x, 'cobro', x.cuenta === 'USD' ? 'Findes' : 'Días de semana', [x.cotiz ? `a ${money(x.cotiz)} por dólar` : '', x.nota].filter(Boolean).join(' · '))).join('') : vacio('Ningún cobro este mes.')}<small class="mut nota-p">Se suman solos en Plata como ingreso.</small></section>
  <button class="btn sec ancho" data-a="tr-valores">Cuánto me pagan${C.jornal ? ` · ${money(C.jornal)}` : ''}${C.finde ? ` · ${usd(C.finde)}` : ''}</button>`;
}

const formValores = (despues) => {
  const C = st.S.cfg.trabajo;
  form({
    titulo: 'Cuánto me pagan',
    pre: '<p class="sub">Si cambiás un valor, vale para los días que marques desde ahora. Los ya marcados no cambian.</p>',
    campos: [
      { k: 'jornal', l: 'Por día, en pesos', t: 'monto', v: C.jornal, req: 1 },
      { k: 'finde', l: 'Viernes a la noche, sábado o domingo, en dólares', t: 'monto', v: C.finde, req: 1 },
      { k: 'saldoArs', l: 'Ya te debían, en pesos (opcional)', t: 'monto', v: C.saldoArs },
      { k: 'saldoUsd', l: 'Ya te debían, en dólares (opcional)', t: 'monto', v: C.saldoUsd },
    ],
    guardar: (o) => { commit((S) => Object.assign(S.cfg.trabajo, o)); toast('Guardado'); if (typeof despues === 'function') despues(); },
  });
};

function alternar(f, turno) {
  const S = st.S, x = S.trabajo.find((y) => y.fecha === f && y.turno === turno);
  if (x) { borrarFila('trabajo', x.id); return; }
  const C = S.cfg.trabajo, moneda = TURNOS[turno].moneda, monto = moneda === 'USD' ? C.finde : C.jornal;
  commit((y) => y.trabajo.push({ id: uid(), fecha: f, turno, monto, moneda, nota: '' }));
  toast(`${TURNOS[turno].t} ${fCorta(f)}: ${plata(monto, moneda)}`);
}
function marcarDia(f) {
  if (f > hoy()) { toast('Ese día todavía no llegó'); return; }
  if (sinValores()) { formValores(() => marcarDia(f)); return; }
  const ts = turnosDe(f);
  if (ts.length === 1) { alternar(f, ts[0]); return; }
  const on = (t) => st.S.trabajo.some((x) => x.fecha === f && x.turno === t);
  sheet(`Viernes ${fCorta(f)}`, `<div class="opciones">${ts.map((t) => `<button data-a="tr-turno" data-f="${f}" data-t="${t}" data-x>${on(t) ? ic('ok') : '<i class="punto"></i>'}${on(t) ? `Quitar ${t === 'dia' ? 'el día' : 'la noche'}` : t === 'dia' ? `De día · ${money(st.S.cfg.trabajo.jornal)}` : `De noche · ${usd(st.S.cfg.trabajo.finde)}`}</button>`).join('')}</div>`);
}
function editarDia(id) {
  const x = st.S.trabajo.find((y) => y.id === id);
  if (!x) return;
  form({
    titulo: `${TURNOS[x.turno].t} ${fCorta(x.fecha)}`,
    campos: [
      { k: 'monto', l: 'Cuánto vale este día', t: 'monto', v: x.monto, req: 1 },
      { k: 'moneda', l: 'Moneda', t: 'chips', ops: MONEDAS, v: x.moneda },
      { k: 'nota', l: 'Nota (opcional)', v: x.nota, ph: 'Ej.: medio día' },
    ],
    guardar: (o) => guardarFila('trabajo', id, o), borrar: () => borrarFila('trabajo', id),
  });
}
function formCobro(id) {
  const S = st.S, x = S.cobros.find((y) => y.id === id);
  form({
    titulo: x ? 'Editar cobro' : 'Nuevo cobro',
    campos: [
      { k: 'monto', l: 'Cuánto te dieron', t: 'monto', v: x?.monto, req: 1 },
      { k: 'moneda', l: 'Te lo dieron en', t: 'chips', ops: MONEDAS, v: x?.moneda || 'ARS' },
      { k: 'cuenta', l: 'Para pagar', t: 'chips', ops: [['ARS', 'Días de semana'], ['USD', 'Findes']], v: x?.cuenta || 'ARS' },
      { k: 'cotiz', l: 'Valor del dólar', t: 'monto', v: x?.cotiz },
      { k: 'fecha', l: 'Fecha', t: 'fecha', v: x?.fecha || hoy() },
      { k: 'nota', l: 'Nota (opcional)', v: x?.nota },
    ],
    validar: (o) => (o.moneda !== o.cuenta && !o.cotiz ? 'Poné a cuánto se tomó el dólar.' : null),
    guardar: (o) => {
      o.fecha ||= hoy();
      if (o.moneda === 'ARS' && o.cuenta === 'ARS') o.cotiz = 0;
      guardarFila('cobros', id, o, `Cobro de ${plata(o.monto, o.moneda)} guardado`);
    },
    borrar: x && (() => borrarFila('cobros', id)),
  });
  const f = $('dialog[open] form'), el = f.elements, caja = el.cotiz.closest('label'), nota = document.createElement('small');
  nota.className = 'mut';
  caja.append(nota);
  let propio = !!x?.cotiz; // si se escribió a mano, no se pisa con el automático
  const num = (n) => Number(el[n].value.replace(/\D/g, '')) || 0;
  const poner = () => {
    const dif = el.moneda.value === 'USD' || el.cuenta.value === 'USD', v = valorDolar(st.S);
    caja.style.display = dif ? '' : 'none';
    if (dif && !propio) el.cotiz.value = v ? v.toLocaleString('es-AR') : '';
    const c = { monto: num('monto'), cotiz: num('cotiz'), moneda: el.moneda.value, cuenta: el.cuenta.value };
    nota.textContent = [propio ? '' : v ? `Dólar ${CASAS[casaDe(st.S)]} del ${cuandoDolar(st.S)}.` : dolarFallo() ? 'No se pudo consultar: escribilo vos.' : 'Consultando…', c.monto && c.cotiz ? c.moneda === 'USD' && c.cuenta === 'USD' ? `En Plata suma ${money(enPesos(c))}.` : `Descuenta ${plata(valorCobro(c), c.cuenta)}.` : ''].filter(Boolean).join(' ');
  };
  f.addEventListener('input', (e) => { if (e.target === el.cotiz) propio = num('cotiz') > 0; poner(); });
  // Al elegir la moneda se propone la cuenta de esa moneda; después se puede cambiar.
  f.addEventListener('change', (e) => { if (e.target.name === 'moneda') el.cuenta.value = e.target.value; poner(); });
  poner();
  actualizarDolar().then(() => { if (f.isConnected) poner(); });
}

const formDolar = () => form({
  titulo: 'Valor del dólar',
  pre: '<p class="sub">Se consulta solo en dolarapi.com cuando abrís Trabajo, cargás un cobro o tenés dólares ahorrados y abrís Plata. Sin internet queda el último valor. En cada cobro lo podés cambiar.</p>',
  campos: [
    { k: 'casa', l: 'Cuál', t: 'chips', ops: Object.entries(CASAS), v: casaDe(st.S) },
    { k: 'lado', l: 'Precio', t: 'chips', ops: [['compra', 'Compra'], ['venta', 'Venta']], v: st.S.cfg.dolar.lado === 'venta' ? 'venta' : 'compra' },
  ],
  guardar: (o) => { commit((S) => Object.assign(S.cfg.dolar, o)); actualizarDolar(true); },
});

acciones({
  'tr-dolar': formDolar,
  cobro: (d) => formCobro(d.id), 'tr-hoy': () => marcarDia(hoy()), 'tr-dia': (d) => marcarDia(d.f), 'tr-turno': (d) => alternar(d.f, d.t),
  'tr-edit': (d) => editarDia(d.id), 'tr-valores': () => formValores(), 'tr-mes': (d) => { mes = masMes(mes, +d.d); render(); },
});
