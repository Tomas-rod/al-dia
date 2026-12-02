import { esc, num, hoy, uid, sum, mesDe, masMes, mesLargo, masDias, lunes, diaSem, diasMes, fechaEnMes, fCorta, fLarga, durTxt, DIA2, MES3, cap, reloj, porFecha } from './util.js';
import { st, commit, render } from './store.js';
import { acciones, ic, subtabs, vacio, selMes, form, sheet, toast, confirmar, guardarFila, borrarFila } from './ui.js';
import { barras, lineas } from './charts.js';
import { GRUPOS, PLANTILLAS, CARDIO, TIPOS, ejercicio } from './catalogo.js';
import { volSesion, seriesSesion, prsSesion, progresion, records, sugerencia, volumenSemanal, MIN_SERIES, racha, asistencia, ritmo, ordenadas } from './calc.js';
import { elegirEjercicio, biblioteca, nombreEj, miniBtn, tira } from './ejercicios.js';
import { vistaCurso, empezar, editarSesion, prTxt } from './curso.js';
import { CARITAS } from './texto.js';

export { empezar };
let ejSel = null, semana = null, mes = mesDe(hoy()), anio = +hoy().slice(0, 4), fRut = '', fEj = '', mostrar = 20;
const TABS = [['rutinas', 'Rutinas'], ['curso', 'En curso'], ['progresion', 'Progresión'], ['racha', 'Racha'], ['cardio', 'Cardio']];

export function vistaEntreno(sub = 'rutinas', id) {
  if (sub === 'rutina') return editorRutina(id);
  const V = { rutinas, curso: vistaCurso, progresion: vistaProg, racha: vistaRacha, cardio: vistaCardio };
  if (!V[sub]) sub = 'rutinas';
  return `${subtabs('entreno', TABS, sub)}${V[sub]()}`;
}
const pto = (c) => `<i class="punto" style="background:${c == null ? 'var(--c-neutro)' : `var(--c${c})`}"></i>`;
const colorLibre = () => { const u = st.S.rutinas.map((r) => r.color); return [0, 1, 2, 3, 4, 5].sort((a, b) => u.filter((x) => x === a).length - u.filter((x) => x === b).length)[0]; };

// ── a) Rutinas ──
function rutinas() {
  const S = st.S, h = hoy();
  const sem = [1, 2, 3, 4, 5, 6, 7].map((d) => { const r = S.rutinas.find((x) => x.dias.includes(d)); return `<div class="sem-d${d === diaSem(h) ? ' hoy' : ''}"><span>${DIA2[d]}</span>${r ? pto(r.color) : '<i class="punto nada"></i>'}<small>${r ? esc(r.nombre) : '–'}</small></div>`; }).join('');
  return `<section class="card"><h2>Mi semana</h2><div class="sem">${sem}</div></section>
  ${S.rutinas.map((r) => `<section class="card"><div class="entre"><a class="sin-dec" href="#/entreno/rutina/${r.id}"><h2 class="sin">${pto(r.color)}${esc(r.nombre)}</h2><small class="mut">${r.dias.length ? r.dias.map((d) => DIA2[d]).join(', ') : 'Sin días asignados'} · ${r.items.length} ejercicios</small></a><button class="btn chico" data-a="empezar" data-id="${r.id}">${ic('play')} Empezar</button></div>${r.items.length ? tira(r.items.map((i) => i.ej)) : '<p class="sub ejs">Todavía sin ejercicios</p>'}<a class="agregar" href="#/entreno/rutina/${r.id}">${ic('lapiz')} Editar</a></section>`).join('') || vacio('Todavía no armaste ninguna rutina.')}
  <div class="dos"><button class="btn" data-a="ru-nueva">${ic('mas')} Nueva rutina</button><button class="btn sec" data-a="ru-plant">Plantillas</button></div>
  ${biblioteca()}`;
}
function editorRutina(id) {
  const r = st.S.rutinas.find((x) => x.id === id);
  if (!r) return vacio('Esa rutina ya no existe.', '<a class="btn" href="#/entreno/rutinas">Ver rutinas</a>');
  return `<a class="volver" href="#/entreno/rutinas">${ic('izq')} Rutinas</a>
  <section class="card"><label class="f"><span class="lab">Nombre</span><input value="${esc(r.nombre)}" data-c="ru-nombre" data-id="${r.id}"></label>
  <fieldset class="f"><legend class="lab">Días</legend><div class="chips dias">${[1, 2, 3, 4, 5, 6, 7].map((d) => `<button class="chip${r.dias.includes(d) ? ' on' : ''}" data-a="ru-dia" data-id="${r.id}" data-d="${d}" aria-pressed="${r.dias.includes(d)}"><span>${DIA2[d]}</span></button>`).join('')}</div></fieldset>
  <fieldset class="f"><legend class="lab">Color</legend><div class="colores">${[0, 1, 2, 3, 4, 5].map((c) => `<button class="color${r.color === c ? ' on' : ''}" style="background:var(--c${c})" data-a="ru-color" data-id="${r.id}" data-k="${c}" aria-label="Color ${c + 1}" aria-pressed="${r.color === c}"></button>`).join('')}</div></fieldset></section>
  <section class="card"><header class="card-h"><h2>Ejercicios</h2><small class="mut">${sum(r.items, (i) => i.series)} series</small></header><ul class="lista">${r.items.map((i, n) => `<li>${miniBtn(i.ej)}<button class="li-main" data-a="ru-item" data-id="${r.id}" data-n="${n}"><span><b>${esc(nombreEj(i.ej))}</b><small>${i.series} × ${i.min}–${i.max} · descanso ${reloj(i.descanso)}${i.notas ? ` · ${esc(i.notas)}` : ''}</small></span></button>${n ? `<button class="ibtn" data-a="ru-subir" data-id="${r.id}" data-n="${n}" aria-label="Subir ${esc(nombreEj(i.ej))}">${ic('arriba')}</button>` : ''}</li>`).join('')}</ul><button class="agregar" data-a="ru-agregar" data-id="${r.id}">${ic('mas')} Agregar ejercicio</button></section>
  <button class="btn ancho" data-a="empezar" data-id="${r.id}">${ic('play')} Empezar</button><button class="btn texto rojo ancho" data-a="ru-borrar" data-id="${r.id}">Borrar rutina</button>`;
}
function editarItem(r, n, ej) {
  const i = n == null ? { ej, series: 3, min: 8, max: 12, descanso: 90, notas: '' } : r.items[n];
  form({
    titulo: nombreEj(i.ej),
    campos: [
      { k: 'series', l: 'Series', t: 'int', v: i.series, req: 1, medio: 1 }, { k: 'descanso', l: 'Descanso (seg)', t: 'int', v: i.descanso, req: 1, medio: 1 },
      { k: 'min', l: 'Reps mínimas', t: 'int', v: i.min, req: 1, medio: 1 }, { k: 'max', l: 'Reps máximas', t: 'int', v: i.max, req: 1, medio: 1 },
      { k: 'notas', l: 'Notas', v: i.notas, ph: 'Agarre, altura del asiento…' },
    ],
    validar: (o) => (o.min > o.max ? 'El mínimo de repeticiones no puede superar al máximo.' : o.series > 20 ? 'Son demasiadas series.' : null),
    guardar: (o) => commit(() => { delete r.demo; if (n == null) r.items.push({ ej, ...o }); else Object.assign(i, o); }),
    borrar: n != null && (() => commit(() => { delete r.demo; r.items.splice(n, 1); })),
  });
}
function plantillas() {
  sheet('Plantillas', `<div class="opciones">${PLANTILLAS.map((p) => `<button data-a="ru-usar" data-id="${p.id}" data-x><span><b>${p.nombre}</b><small class="mut">${p.detalle} · ${p.rutinas.map((r) => r.nombre).join(', ')}</small></span></button>`).join('')}</div>`);
}

// ── c) Progresión ──
function vistaProg() {
  const S = st.S, ses = ordenadas(S);
  if (!ses.length) return vacio('Cuando registres entrenamientos vas a ver acá tu progreso.', '<a class="btn" href="#/entreno/rutinas">Ir a rutinas</a>');
  const usados = [...new Set(ses.flatMap((s) => s.items.map((i) => i.ej)))].sort((a, b) => nombreEj(a).localeCompare(nombreEj(b)));
  if (!usados.includes(ejSel)) ejSel = ses.at(-1).items[0]?.ej || usados[0];
  const p = progresion(S, ejSel), rec = records(S, ejSel), lab = p.map((x) => fCorta(x.fecha)), ob = S.rutinas.flatMap((r) => r.items).find((i) => i.ej === ejSel), sg = sugerencia(S, ejSel, ob);
  const reps = Object.entries(rec.reps).map(([k, v]) => [+k, v]).sort((a, b) => b[0] - a[0]).slice(0, 4);
  const g = (titulo, k, color) => `<section class="card">${lineas({ titulo, labels: lab, fmt: (v) => `${num(v, 1)} kg`, fy: (v) => num(v, 1), series: [{ nombre: titulo, color, vals: p.map((x) => x[k] || null) }] })}</section>`;
  const sugs = [...new Set(S.rutinas.flatMap((r) => r.items.map((i) => i.ej)))].map((ej) => [ej, sugerencia(S, ej, S.rutinas.flatMap((r) => r.items).find((i) => i.ej === ej))]).filter(([, s]) => s);
  return `${sugs.length ? `<section class="card"><h2>Para subir de peso</h2><ul class="lista">${sugs.map(([ej, s]) => `<li><span><b>${esc(nombreEj(ej))}</b><small>Completaste el tope del rango</small></span><strong>${num(s.desde, 2)} → ${num(s.hasta, 2)} kg</strong></li>`).join('')}</ul></section>` : ''}
  <label class="f"><span class="lab">Ejercicio</span><select data-c="pr-ej">${usados.map((e) => `<option value="${esc(e)}"${e === ejSel ? ' selected' : ''}>${esc(nombreEj(e))}</option>`).join('')}</select></label><div class="ej-tit">${miniBtn(ejSel)}<b>${esc(nombreEj(ejSel))}</b></div>
  <div class="tres"><div class="kpi"><span>Mejor peso</span><b>${rec.kg ? `${num(rec.kg, 2)} kg` : '–'}</b></div><div class="kpi"><span>1RM estimado</span><b>${rec.rm ? `${num(rec.rm, 1)} kg` : '–'}</b></div><div class="kpi"><span>Sesiones</span><b>${p.length}</b></div></div>
  ${sg ? `<p class="sug">${ic('arriba')}<span>Subí a <b>${num(sg.hasta, 2)} kg</b> la próxima (+${num(sg.inc, 1)} kg)</span></p>` : ''}
  <section class="card"><h2>Más repeticiones por peso</h2><ul class="lista chica">${reps.map(([k, v]) => `<li><span>${k ? `${num(k, 2)} kg` : 'Peso corporal'}</span><strong>${v} reps</strong></li>`).join('') || '<li class="mut">Sin series efectivas</li>'}</ul></section>
  ${rec.kg ? g('Peso máximo', 'kg', 'var(--c0)') + g('1RM estimado (Epley)', 'rm', 'var(--c1)') + g('Volumen por sesión', 'vol', 'var(--c2)') : `<section class="card">${lineas({ titulo: 'Repeticiones máximas', labels: lab, fmt: (v) => num(v), series: [{ nombre: 'Reps', color: 'var(--c0)', vals: p.map((x) => x.reps) }] })}</section>`}
  ${volSemana()}${historial(ses)}`;
}
function volSemana() {
  semana ||= lunes(hoy());
  const v = volumenSemanal(st.S, semana), max = Math.max(12, ...Object.values(v));
  return `<section class="card"><h2>Volumen semanal por grupo</h2>${selMes(`${fCorta(semana)} al ${fCorta(masDias(semana, 6))}`, 'pr-sem')}<ul class="vol">${GRUPOS.map((g) => {
    const n = v[g.id], bajo = n < MIN_SERIES;
    return `<li><span>${g.nombre}</span><div class="barra"><i style="width:${(n / max) * 100}%"></i></div><b>${n}</b><small class="${bajo ? 'ambar' : 'mut'}">${bajo ? '⚠ Bajo' : ''}</small></li>`;
  }).join('')}</ul><small class="mut">Series efectivas completadas. Se avisa con menos de ${MIN_SERIES} por semana.</small></section>`;
}
function historial(ses) {
  const S = st.S, nombres = [...new Set(ses.map((s) => s.rutinaNombre))], ejs = [...new Set(ses.flatMap((s) => s.items.map((i) => i.ej)))].sort((a, b) => nombreEj(a).localeCompare(nombreEj(b)));
  if (!nombres.includes(fRut)) fRut = '';
  if (!ejs.includes(fEj)) fEj = '';
  const xs = [...ses].reverse().filter((s) => (!fRut || s.rutinaNombre === fRut) && (!fEj || s.items.some((i) => i.ej === fEj)));
  return `<section class="card"><header class="card-h"><h2>Historial</h2><small class="mut">${xs.length} sesiones</small></header><div class="dos"><label class="f"><span class="lab">Rutina</span><select data-c="hi-rut"><option value="">Todas</option>${nombres.map((n) => `<option${n === fRut ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label><label class="f"><span class="lab">Ejercicio</span><select data-c="hi-ej"><option value="">Todos</option>${ejs.map((e) => `<option value="${esc(e)}"${e === fEj ? ' selected' : ''}>${esc(nombreEj(e))}</option>`).join('')}</select></label></div>
  <ul class="lista">${xs.slice(0, mostrar).map((s) => `<li><button class="li-main" data-a="hi-ver" data-id="${s.id}"><span><b>${pto(s.color)}${esc(s.rutinaNombre)}</b><small>${fLarga(s.fecha)} · ${durTxt(s.dur)} · ${seriesSesion(s)} series</small></span><strong>${num(volSesion(s))} kg</strong></button></li>`).join('')}</ul>${xs.length > mostrar ? '<button class="agregar" data-a="hi-mas">Ver más</button>' : ''}</section>`;
}
function verSesion(id) {
  const S = st.S, s = S.sesiones.find((x) => x.id === id), prs = prsSesion(S, s);
  const marca = (x) => (x.tipo === 'efectiva' ? '' : ` <small class="mut">${TIPOS[x.tipo].toLowerCase()}</small>`);
  sheet(`${s.rutinaNombre} · ${fCorta(s.fecha)}`, `<p class="sub">${durTxt(s.dur)} · ${num(volSesion(s))} kg · ${seriesSesion(s)} series${s.sensacion ? ` · te sentiste ${CARITAS[s.sensacion].toLowerCase()}` : ''}</p>${s.notas ? `<p class="nota">${esc(s.notas)}</p>` : ''}${prs.length ? `<div class="card plano"><h2>Récords</h2>${prs.map((p) => `<p class="sub"><b>${esc(nombreEj(p.ej))}</b>: ${prTxt(p)}</p>`).join('')}</div>` : ''}${s.items.map((i) => `<h3>${esc(nombreEj(i.ej))}</h3><ul class="lista chica">${i.series.map((x, n) => `<li><span>Serie ${n + 1}${marca(x)}</span><span>${x.kg ? `${num(x.kg, 2)} kg × ` : ''}${x.reps}${x.rir != null ? ` · RIR ${num(x.rir, 1)}` : ''}${x.rpe != null ? ` · RPE ${num(x.rpe, 1)}` : ''}</span></li>`).join('')}</ul>${i.notas ? `<p class="nota">${esc(i.notas)}</p>` : ''}`).join('')}<div class="fila-btn"><button class="btn sec rojo" data-a="hi-borrar" data-id="${s.id}" data-x>${ic('basura')} Borrar</button><button class="btn" data-a="hi-editar" data-id="${s.id}" data-x>Editar</button></div>`);
}

// ── d) Racha ──
function vistaRacha() {
  const S = st.S, h = hoy(), k = racha(S, h), a = asistencia(S, mes, h);
  const celdas = Array.from({ length: diaSem(mes + '-01') - 1 }, () => '<div class="celda vac"></div>');
  const usadas = new Map();
  for (let d = 1; d <= diasMes(mes); d++) {
    const f = fechaEnMes(mes, d), ss = S.sesiones.filter((s) => s.fecha === f);
    ss.forEach((s) => usadas.set(s.rutinaNombre, s.color));
    celdas.push(`<div class="celda corta${f === h ? ' hoy' : ''}"><b>${d}</b>${ss.map((s) => `<i class="marca" style="background:${s.color == null ? 'var(--c-neutro)' : `var(--c${s.color})`}" title="${esc(s.rutinaNombre)}"></i>`).join('')}</div>`);
  }
  return `<div class="tres"><div class="kpi fuerte"><span>Racha actual</span><b>${k.actual} ${k.actual === 1 ? 'semana' : 'semanas'}</b></div><div class="kpi"><span>Récord</span><b>${k.record} ${k.record === 1 ? 'semana' : 'semanas'}</b></div><div class="kpi"><span>Esta semana</span><b>${k.semana} de ${k.meta}</b></div></div>
  <button class="agregar" data-a="ra-meta">${ic('lapiz')} Objetivo: ${k.meta} entrenamientos por semana</button>
  <section class="card cal">${selMes(mesLargo(mes), 'ra-mes')}<div class="cal-h">${DIA2.slice(1).map((d) => `<span>${d}</span>`).join('')}</div><div class="cal-g">${celdas.join('')}</div>${usadas.size ? `<div class="ley">${[...usadas].map(([n, c]) => `<span>${pto(c)}${esc(n)}</span>`).join('')}</div>` : ''}</section>
  <div class="tres"><div class="kpi"><span>Entrenamientos</span><b>${a.n}</b></div><div class="kpi"><span>Horas</span><b>${num(a.horas, 1)}</b></div><div class="kpi"><span>Asistencia</span><b>${a.pct == null ? '–' : `${a.pct}%`}</b></div></div>
  <section class="card">${selMes(String(anio), 'ra-anio')}${heatmap()}</section>`;
}
function heatmap() {
  const S = st.S, ini = lunes(`${anio}-01-01`), m = {};
  for (const s of S.sesiones) m[s.fecha] = (m[s.fecha] || 0) + s.dur;
  const niv = (x) => (!x ? 0 : x < 40 ? 1 : x < 60 ? 2 : x < 80 ? 3 : 4);
  let r = '', t = '', n = 0, mesAnt = -1;
  for (let w = 0, f = ini; w < 54 && f <= `${anio}-12-31`; w++) for (let d = 0; d < 7; d++, f = masDias(f, 1)) {
    if (+f.slice(0, 4) !== anio) continue;
    const x = m[f];
    if (x) n++;
    r += `<rect x="${w * 13 + 18}" y="${d * 13 + 14}" width="11" height="11" rx="2.5" class="hm${niv(x)}"${x ? ` tabindex="0" data-tip="${esc(JSON.stringify([fLarga(f), ['entrenados', durTxt(x), 'var(--c0)']]))}"` : ''}/>`;
    if (+f.slice(8) <= 7 && d === 0 && +f.slice(5, 7) !== mesAnt) { mesAnt = +f.slice(5, 7); t += `<text x="${w * 13 + 18}" y="9">${cap(MES3[mesAnt - 1])}</text>`; }
  }
  return `<figure class="graf"><figcaption>${n} días entrenados en ${anio}</figcaption><div class="scroll hm-s"><svg viewBox="0 0 708 106" style="width:708px;max-width:none" role="img" aria-label="Mapa de calor ${anio}">${['Lu', 'Mi', 'Vi', 'Do'].map((x, i) => `<text x="0" y="${i * 26 + 23}">${x}</text>`).join('')}${t}${r}</svg></div><div class="ley"><span>Menos minutos</span>${[0, 1, 2, 3, 4].map((x) => `<svg width="11" height="11"><rect width="11" height="11" rx="2.5" class="hm${x}"/></svg>`).join('')}<span>Más</span></div></figure>`;
}

// ── e) Cardio ──
function vistaCardio() {
  const S = st.S, xs = [...S.cardio].sort(porFecha).reverse(), l = lunes(hoy()), sems = Array.from({ length: 8 }, (_, i) => masDias(l, (i - 7) * 7));
  const vals = sems.map((s) => sum(S.cardio.filter((c) => c.fecha >= s && c.fecha <= masDias(s, 6)), (c) => c.min) || null);
  return `<button class="btn ancho" data-a="cardio">${ic('mas')} Registrar cardio</button><section class="card">${barras({ titulo: 'Minutos de cardio por semana', labels: sems.map(fCorta), fmt: (v) => `${num(v)} min`, fy: (v) => num(v), series: [{ nombre: 'Minutos', color: 'var(--c0)', vals }] })}</section>
  <section class="card"><h2>Registros</h2>${xs.length ? `<ul class="lista">${xs.slice(0, 60).map((c) => `<li><button class="li-main" data-a="cardio" data-id="${c.id}"><span><b>${CARDIO[c.tipo]}</b><small>${[fLarga(c.fecha), ritmo(c), c.kcal ? `${num(c.kcal)} kcal` : '', c.sensacion ? CARITAS[c.sensacion] : ''].filter(Boolean).join(' · ')}</small></span><strong>${num(c.min)} min${c.km ? ` · ${num(c.km, 2)} km` : ''}</strong></button></li>`).join('')}</ul>` : vacio('Todavía no registraste cardio.')}</section>`;
}
export function formCardio(id) {
  const c = st.S.cardio.find((x) => x.id === id), u = [...st.S.cardio].sort(porFecha).at(-1);
  form({
    titulo: c ? 'Editar cardio' : 'Cardio',
    campos: [
      { k: 'tipo', l: 'Tipo', t: 'chips', ops: Object.entries(CARDIO), v: c?.tipo || u?.tipo || 'correr' },
      { k: 'min', l: 'Minutos', t: 'dec', v: c?.min, req: 1, medio: 1 }, { k: 'km', l: 'Distancia (km)', t: 'dec', v: c?.km, ph: 'Opcional', medio: 1 },
      { k: 'kcal', l: 'Calorías', t: 'int', v: c?.kcal, ph: 'Opcional', medio: 1 }, { k: 'fecha', l: 'Fecha', t: 'fecha', v: c?.fecha || hoy(), medio: 1 },
      { k: 'sensacion', l: 'Sensación', t: 'escala', v: c?.sensacion ?? '' },
    ],
    guardar: (o) => { o.fecha ||= hoy(); guardarFila('cardio', id, o, ritmo(o) ? `Guardado · ${ritmo(o)}` : 'Cardio guardado'); },
    borrar: c && (() => borrarFila('cardio', id)),
  });
}

const rut = (id) => st.S.rutinas.find((r) => r.id === id);
const tomarDias = (r, dias) => { for (const o of st.S.rutinas) if (o !== r) o.dias = o.dias.filter((d) => !dias.includes(d)); };
acciones({
  'ru-nueva': () => form({ titulo: 'Nueva rutina', campos: [{ k: 'nombre', l: 'Nombre', req: 1, ph: 'Ej.: Push' }], ok: 'Crear', guardar: (o) => { const id = uid(); commit((S) => S.rutinas.push({ id, nombre: o.nombre, color: colorLibre(), dias: [], items: [] })); location.hash = `#/entreno/rutina/${id}`; } }),
  'ru-plant': plantillas,
  'ru-usar': async (d) => {
    const p = PLANTILLAS.find((x) => x.id === d.id);
    if (st.S.rutinas.length && !(await confirmar(p.nombre, 'Se agregan estas rutinas y pasan a ocupar sus días de la semana. Las rutinas que ya tenés se conservan, sin esos días.', 'Usar plantilla'))) return;
    commit((S) => { for (const r of p.rutinas) { tomarDias(null, r.dias); S.rutinas.push({ id: uid(), nombre: r.nombre, color: colorLibre(), dias: [...r.dias], items: r.items.map((i) => ({ ...i })) }); } });
    toast('Plantilla agregada');
  },
  'ru-nombre': (d, el) => commit(() => { const r = rut(d.id); r.nombre = el.value.trim() || r.nombre; delete r.demo; }),
  'ru-dia': (d) => commit(() => { const r = rut(d.id), n = +d.d; delete r.demo; if (r.dias.includes(n)) r.dias = r.dias.filter((x) => x !== n); else { tomarDias(r, [n]); r.dias = [...r.dias, n].sort(); } }),
  'ru-color': (d) => commit(() => { const r = rut(d.id); r.color = +d.k; delete r.demo; }),
  'ru-item': (d) => editarItem(rut(d.id), +d.n),
  'ru-subir': (d) => commit(() => { const r = rut(d.id), n = +d.n; delete r.demo; r.items.splice(n - 1, 0, r.items.splice(n, 1)[0]); }),
  'ru-agregar': (d) => elegirEjercicio('Agregar ejercicio', (ej) => setTimeout(() => editarItem(rut(d.id), null, ej))),
  'ru-borrar': async (d) => {
    const r = rut(d.id);
    if (!(await confirmar('Borrar rutina', `Se borra “${r.nombre}”. Las sesiones que hiciste con ella se conservan.`))) return;
    commit((S) => { S.rutinas = S.rutinas.filter((x) => x !== r); });
    location.hash = '#/entreno/rutinas';
  },
  'pr-ej': (d, el) => { ejSel = el.value; render(); },
  'pr-sem': (d) => { semana = masDias(semana, d.d * 7); render(); },
  'hi-rut': (d, el) => { fRut = el.value; render(); },
  'hi-ej': (d, el) => { fEj = el.value; render(); },
  'hi-mas': () => { mostrar += 20; render(); },
  'hi-ver': (d) => verSesion(d.id),
  'hi-borrar': (d) => borrarFila('sesiones', d.id),
  'hi-editar': (d) => editarSesion(d.id),
  'ra-mes': (d) => { mes = masMes(mes, +d.d); render(); },
  'ra-anio': (d) => { anio += +d.d; render(); },
  'ra-meta': () => form({ titulo: 'Objetivo semanal', campos: [{ k: 'n', l: 'Entrenamientos por semana', t: 'int', v: st.S.cfg.metaSemanal, req: 1 }], validar: (o) => (o.n < 1 || o.n > 14 ? 'Elegí un número entre 1 y 14.' : null), guardar: (o) => commit((S) => { S.cfg.metaSemanal = o.n; }) }),
});
