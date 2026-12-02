import { esc, num, signo, hoy, uid, avg, masDias, difDias, lunes, mesDe, masMes, mesLargo, mesCorto, diasMes, fCorta, fLarga, porFecha, diaSem, DIA2 } from './util.js';
import { st, commit, render, fotos } from './store.js';
import { acciones, ic, subtabs, vacio, selMes, form, sheet, toast, confirmar, guardarFila, borrarFila, barra } from './ui.js';
import { barras, lineas, dispersion } from './charts.js';
import { pesoSemanal, mensual, progresoPeso, horasSueno, aguaDia, delDia, resumen, rendimientos, pearson, racha } from './calc.js';

const TABS = [['peso', 'Peso y medidas'], ['habitos', 'Hábitos'], ['fotos', 'Fotos'], ['resumen', 'Resumen']];
const MED = { cintura: 'Cintura', cadera: 'Cadera', pecho: 'Pecho', brazo: 'Brazo', muslo: 'Muslo', gemelo: 'Gemelo', cuello: 'Cuello', grasa: '% de grasa' };
let dia = hoy(), medSel = 'cintura', rango = 'sem', ref = hoy(), rel = 'sueno-rend', pose = 'frente', cmp = [null, null], cache = null, urls = new Map();

export function vistaSalud(sub = 'peso') {
  const V = { peso: vistaPeso, habitos, fotos: vistaFotos, resumen: vistaResumen };
  if (!V[sub]) sub = 'peso';
  return `${subtabs('salud', TABS, sub)}${V[sub]()}`;
}

// ── a) Peso y medidas ──
function vistaPeso() {
  const S = st.S, ps = [...S.pesos].sort(porFecha), sem = pesoSemanal(S), pr = progresoPeso(S), m = mensual(S.pesos, 'kg');
  const cab = `<div class="dos"><button class="btn" data-a="peso">${ic('mas')} Peso</button><button class="btn sec" data-a="medida">${ic('mas')} Medidas</button></div>`;
  if (!ps.length) return cab + vacio('Registrá tu peso para ver tu evolución.') + medidas();
  const ult = ps.at(-1), semAct = sem.at(-1), semPrev = sem.at(-2), vent = ps.filter((p) => difDias(p.fecha, ult.fecha) <= 60);
  const dias = Array.from({ length: difDias(vent[0].fecha, ult.fecha) + 1 }, (_, i) => masDias(vent[0].fecha, i));
  const porSem = Object.fromEntries(sem.map((x) => [x.sem, x.kg])), prom = dias.map((f) => (diaSem(f) === 4 || f === ult.fecha || f === vent[0].fecha ? porSem[lunes(f)] ?? null : null));
  return `${cab}<div class="tres"><div class="kpi"><span>Último</span><b>${num(ult.kg, 1)} kg</b><small class="mut">${fCorta(ult.fecha)}</small></div><div class="kpi fuerte"><span>Promedio semanal</span><b>${num(semAct.kg, 1)} kg</b></div><div class="kpi"><span>Vs. sem. anterior</span><b>${semPrev ? signo(semAct.kg - semPrev.kg, 1, ' kg') : '–'}</b></div></div>
  <section class="card"><div class="entre"><h2 class="sin">Peso objetivo</h2><button class="mini" data-a="peso-obj">${pr ? `${num(pr.obj, 1)} kg` : 'Definir'}</button></div>${pr ? `${barra(pr.pct)}<div class="entre sub"><span>${num(pr.ini, 1)} kg al inicio</span><span>${Math.abs(pr.falta) < 0.05 ? 'Llegaste' : `faltan ${num(Math.abs(pr.falta), 1)} kg`}</span></div>` : ''}</section>
  <section class="card">${lineas({ titulo: 'Peso diario y promedio semanal', labels: dias.map(fCorta), fmt: (v) => `${num(v, 1)} kg`, fy: (v) => num(v, 1), series: [{ nombre: 'Día', color: 'var(--c0)', puntos: true, vals: dias.map((f) => S.pesos.find((p) => p.fecha === f)?.kg ?? null) }, { nombre: 'Promedio semanal', color: 'var(--c1)', vals: prom }] })}</section>
  <section class="card">${lineas({ titulo: 'Peso promedio mes a mes', labels: m.map((x) => mesCorto(x.mes)), fmt: (v) => `${num(v, 1)} kg`, fy: (v) => num(v, 1), series: [{ nombre: 'Peso', color: 'var(--c0)', vals: m.map((x) => x.v) }] })}${difs(m, ' kg')}</section>
  ${medidas()}
  <section class="card"><h2>Registros de peso</h2><ul class="lista chica">${ps.slice(-15).reverse().map((p) => `<li><button class="li-main" data-a="peso" data-id="${p.id}"><span>${fLarga(p.fecha)}</span><strong>${num(p.kg, 1)} kg</strong></button></li>`).join('')}</ul></section>`;
}
const difs = (m, u) => (m.length > 1 ? `<div class="difs"><span>Mes anterior <b>${signo(m.at(-1).v - m.at(-2).v, 1, u)}</b></span><span>Desde el inicio <b>${signo(m.at(-1).v - m[0].v, 1, u)}</b></span></div>` : '');
function medidas() {
  const S = st.S, con = Object.keys(MED).filter((k) => S.medidas.some((x) => x[k] != null));
  if (!con.length) return vacio('Cargá tus medidas una vez por mes para compararlas.');
  if (!con.includes(medSel)) medSel = con[0];
  const u = medSel === 'grasa' ? ' %' : ' cm', m = mensual(S.medidas, medSel);
  return `<section class="card"><h2>Medidas</h2><div class="chips filtro">${con.map((k) => `<button class="chip${k === medSel ? ' on' : ''}" data-a="med-sel" data-k="${k}"><span>${MED[k]}</span></button>`).join('')}</div>${lineas({ titulo: `${MED[medSel]} mes a mes`, labels: m.map((x) => mesCorto(x.mes)), fmt: (v) => num(v, 1) + u, fy: (v) => num(v, 1), series: [{ nombre: MED[medSel], color: 'var(--c2)', vals: m.map((x) => x.v) }] })}${difs(m, u)}
  <div class="scroll"><table class="tabla"><thead><tr><th></th><th>Actual</th><th>Mes ant.</th><th>Inicio</th></tr></thead><tbody>${con.map((k) => { const x = mensual(S.medidas, k), a = x.at(-1).v; return `<tr><th>${MED[k]}</th><td>${num(a, 1)}</td><td>${x.length > 1 ? signo(a - x.at(-2).v) : '–'}</td><td>${x.length > 1 ? signo(a - x[0].v) : '–'}</td></tr>`; }).join('')}</tbody></table></div>
  <ul class="lista chica">${[...S.medidas].sort(porFecha).reverse().slice(0, 12).map((x) => `<li><button class="li-main" data-a="medida" data-id="${x.id}"><span>${fLarga(x.fecha)}</span><small class="mut">Editar</small></button></li>`).join('')}</ul></section>`;
}
// Un registro por día: si ya existe, se actualiza.
const porDiaUnico = (tabla, o, msg) => guardarFila(tabla, delDia(st.S, tabla, o.fecha)?.id, o, msg);
export function formPeso(id) {
  const p = st.S.pesos.find((x) => x.id === id), u = [...st.S.pesos].sort(porFecha).at(-1);
  form({
    titulo: p ? 'Editar peso' : 'Peso',
    campos: [{ k: 'kg', l: 'Peso (kg)', t: 'dec', v: p?.kg, ph: u ? num(u.kg, 1) : '', req: 1 }, { k: 'fecha', l: 'Fecha', t: 'fecha', v: p?.fecha || hoy() }],
    validar: (o) => (o.kg < 20 || o.kg > 400 ? 'Revisá el peso cargado.' : null),
    guardar: (o) => { o.fecha ||= hoy(); if (p) guardarFila('pesos', id, o); else porDiaUnico('pesos', o, `${num(o.kg, 1)} kg guardado`); },
    borrar: p && (() => borrarFila('pesos', id)),
  });
}
function formMedida(id) {
  const x = st.S.medidas.find((y) => y.id === id);
  form({
    titulo: x ? 'Editar medidas' : 'Medidas',
    campos: [{ k: 'fecha', l: 'Fecha', t: 'fecha', v: x?.fecha || hoy() }, ...Object.entries(MED).map(([k, l]) => ({ k, l: k === 'grasa' ? `${l} (opcional)` : `${l} (cm)`, t: 'dec', v: x?.[k], medio: 1 }))],
    validar: (o) => (Object.keys(MED).every((k) => o[k] == null) ? 'Cargá al menos una medida.' : null),
    guardar: (o) => { o.fecha ||= hoy(); if (x) guardarFila('medidas', id, o); else porDiaUnico('medidas', o, 'Medidas guardadas'); },
    borrar: x && (() => borrarFila('medidas', id)),
  });
}

// ── b) Hábitos ──
export function sumarAgua(ml, f = hoy()) {
  const id = uid();
  commit((S) => S.agua.push({ id, fecha: f, ml }));
  toast(`+${ml} ml · ${num(aguaDia(st.S, f))} ml`, { accion: 'Deshacer', f: () => commit((S) => { S.agua = S.agua.filter((x) => x.id !== id); }) });
}
function habitos() {
  const S = st.S, C = S.cfg, ml = aguaDia(S, dia), su = delDia(S, 'sueno', dia), pa = delDia(S, 'pasos', dia), an = delDia(S, 'animo', dia), d7 = Array.from({ length: 7 }, (_, i) => masDias(dia, i - 6)), lab = d7.map((f) => DIA2[diaSem(f)]);
  const su7 = S.sueno.filter((x) => x.fecha >= d7[0] && x.fecha <= dia);
  return `${selMes(dia === hoy() ? 'Hoy' : `${DIA2[diaSem(dia)]} ${fCorta(dia)}`, 'ha-dia')}
  <section class="card"><div class="entre"><h2 class="sin">Agua</h2><span><b>${num(ml)}</b> de ${num(C.metaAgua)} ml</span></div>${barra((ml / C.metaAgua) * 100)}<div class="tresb"><button class="btn sec" data-a="ha-agua" data-ml="250">+250 ml</button><button class="btn sec" data-a="ha-agua" data-ml="500">+500 ml</button>${S.agua.some((x) => x.fecha === dia) ? '<button class="btn texto" data-a="ha-agua-menos">Deshacer</button>' : ''}</div></section>
  <section class="card"><div class="entre"><h2 class="sin">Sueño</h2><button class="mini" data-a="sueno" data-f="${dia}">${su ? 'Editar' : 'Registrar'}</button></div>${su ? `<p class="sub"><b class="medio">${num(horasSueno(su), 1)} h</b> · ${su.acostarse} a ${su.levantarse} · calidad ${su.calidad} de 5</p>` : '<p class="mut">Sin registrar.</p>'}${su7.length ? `<p class="sub">Promedio de 7 días: <b>${num(avg(su7, horasSueno), 1)} h</b></p>` : ''}</section>
  <section class="card"><div class="entre"><h2 class="sin">Pasos</h2><button class="mini" data-a="pasos" data-f="${dia}">${pa ? `${num(pa.pasos)}` : 'Registrar'}</button></div>${barra(((pa?.pasos || 0) / C.metaPasos) * 100)}${barras({ titulo: 'Últimos 7 días', labels: lab, fmt: (v) => num(v), series: [{ nombre: 'Pasos', color: 'var(--c1)', vals: d7.map((f) => delDia(S, 'pasos', f)?.pasos || null) }], meta: C.metaPasos, h: 150 })}</section>
  <section class="card"><div class="entre"><h2 class="sin">Energía y ánimo</h2><button class="mini" data-a="animo" data-f="${dia}">${an ? 'Editar' : 'Registrar'}</button></div>${an ? `<p class="sub">Energía <b>${an.energia}</b> de 5 · Ánimo <b>${an.animo}</b> de 5</p>` : '<p class="mut">Sin registrar.</p>'}</section>
  <section class="card"><h2>Suplementos</h2>${S.suplementos.length ? `<ul class="lista">${S.suplementos.map((s) => { const on = S.supTomas.some((t) => t.fecha === dia && t.sup === s.id); return `<li><button class="check${on ? ' on' : ''}" data-a="su-check" data-id="${s.id}" aria-pressed="${on}" aria-label="Tomé ${esc(s.nombre)}">${ic('ok')}</button><button class="li-main" data-a="su-edit" data-id="${s.id}"><span><b>${esc(s.nombre)}</b></span></button></li>`; }).join('')}</ul>` : '<p class="mut">Agregá los que tomás a diario.</p>'}<button class="agregar" data-a="su-edit">${ic('mas')} Agregar suplemento</button></section>`;
}
export function formSueno(f = hoy()) {
  const x = delDia(st.S, 'sueno', f), u = x || [...st.S.sueno].sort(porFecha).at(-1);
  form({
    titulo: 'Sueño',
    campos: [
      { k: 'acostarse', l: 'Me acosté', t: 'hora', v: u?.acostarse || '23:30', medio: 1 }, { k: 'levantarse', l: 'Me levanté', t: 'hora', v: u?.levantarse || '07:30', medio: 1 },
      { k: 'calidad', l: 'Calidad', t: 'escala', v: x?.calidad || 4 }, { k: 'fecha', l: 'Día en que me levanté', t: 'fecha', v: f },
    ],
    validar: (o) => (!o.acostarse || !o.levantarse || o.acostarse === o.levantarse ? 'Cargá las dos horas.' : null),
    guardar: (o) => { o.fecha ||= f; porDiaUnico('sueno', o, `${num(horasSueno(o), 1)} h de sueño`); },
    borrar: x && (() => borrarFila('sueno', x.id)),
  });
}
export function formPasos(f = hoy()) {
  const x = delDia(st.S, 'pasos', f);
  form({ titulo: 'Pasos', campos: [{ k: 'pasos', l: 'Pasos del día', t: 'int', v: x?.pasos ?? '', req: 1 }, { k: 'fecha', l: 'Fecha', t: 'fecha', v: f }], guardar: (o) => { o.fecha ||= f; porDiaUnico('pasos', o, `${num(o.pasos)} pasos guardados`); }, borrar: x && (() => borrarFila('pasos', x.id)) });
}
export function formAnimo(f = hoy()) {
  const x = delDia(st.S, 'animo', f);
  form({ titulo: '¿Cómo estás?', campos: [{ k: 'energia', l: 'Energía', t: 'escala', v: x?.energia ?? '', req: 1 }, { k: 'animo', l: 'Ánimo', t: 'escala', v: x?.animo ?? '', req: 1, ay: '1 = muy bajo · 5 = muy alto' }], guardar: (o) => porDiaUnico('animo', { fecha: f, ...o }, 'Guardado'), borrar: x && (() => borrarFila('animo', x.id)) });
}

// ── Fotos ──
const POSES = { frente: 'Frente', perfil: 'Perfil', espalda: 'Espalda' };
const url = (f) => { if (!urls.has(f.id)) urls.set(f.id, URL.createObjectURL(f.blob)); return urls.get(f.id); };
export function olvidarFotos() { cache = null; urls.forEach((u) => URL.revokeObjectURL(u)); urls = new Map(); }
function vistaFotos() {
  if (!cache) { fotos.todas().then((x) => { cache = x.sort(porFecha); render(); }); return '<p class="mut centro">Cargando fotos…</p>'; }
  const xs = cache.filter((f) => f.pose === pose);
  if (xs.length) { if (!xs.some((f) => f.id === cmp[0])) cmp[0] = xs[0].id; if (!xs.some((f) => f.id === cmp[1])) cmp[1] = xs.at(-1).id; }
  const lado = (n) => { const f = xs.find((x) => x.id === cmp[n]); return `<div><select data-c="fo-cmp" data-n="${n}" aria-label="${n ? 'Después' : 'Antes'}">${xs.map((x) => `<option value="${x.id}"${x.id === cmp[n] ? ' selected' : ''}>${fCorta(x.fecha)}/${x.fecha.slice(2, 4)}</option>`).join('')}</select><img src="${url(f)}" alt="${POSES[pose]} ${fCorta(f.fecha)}"></div>`; };
  return `<div class="chips filtro">${Object.entries(POSES).map(([k, t]) => `<button class="chip${k === pose ? ' on' : ''}" data-a="fo-pose" data-k="${k}"><span>${t}</span></button>`).join('')}</div>
  <label class="btn ancho">${ic('foto')} Agregar foto de ${POSES[pose].toLowerCase()}<input type="file" accept="image/*" hidden data-c="fo-nueva"></label>
  ${xs.length > 1 ? `<section class="card"><h2>Comparar</h2><div class="compara">${lado(0)}${lado(1)}</div></section>` : ''}
  ${xs.length ? `<section class="card"><h2>${POSES[pose]}</h2><div class="galeria">${[...xs].reverse().map((f) => `<button data-a="fo-ver" data-id="${f.id}"><img loading="lazy" src="${url(f)}" alt="${fLarga(f.fecha)}"><small>${fCorta(f.fecha)}</small></button>`).join('')}</div></section>` : vacio('Todavía no hay fotos de esta pose. Quedan guardadas sólo en este dispositivo.')}`;
}
async function achicar(file) {
  const b = await createImageBitmap(file), k = Math.min(1, 1280 / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
  c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  return new Promise((ok, mal) => c.toBlob((x) => (x ? ok(x) : mal(new Error('sin imagen'))), 'image/jpeg', 0.82));
}

// ── c) Resumen ──
function vistaResumen() {
  const S = st.S, sem = rango === 'sem', desde = sem ? lunes(ref) : mesDe(ref) + '-01', hasta = sem ? masDias(desde, 6) : `${mesDe(ref)}-${diasMes(mesDe(ref))}`;
  const antD = sem ? masDias(desde, -7) : masMes(mesDe(ref), -1) + '-01', r = resumen(S, desde, hasta), a = resumen(S, antD, masDias(desde, -1)), k = racha(S, hoy());
  const f = (t, v, x, u, d = 0) => `<tr><th>${t}</th><td><b>${x == null ? '–' : num(x, d) + u}</b></td><td class="mut">${v == null || x == null ? '' : `${signo(x - v, d, u)}`}</td></tr>`;
  const n = difDias(desde, hasta) + 1, ds = Array.from({ length: n }, (_, i) => masDias(desde, i)), rend = rendimientos(S), rd = Object.fromEntries(rend.map((x) => [x.fecha, x.v]));
  const lab = ds.map((x) => (sem ? DIA2[diaSem(x)] : fCorta(x)));
  const REL = {
    'sueno-rend': ['Sueño vs. rendimiento en el gym', 'Horas de sueño', 'Rendimiento %', rend.map((x) => [x.fecha, hs(x.fecha), x.v])],
    'sueno-energia': ['Sueño vs. energía', 'Horas de sueño', 'Energía', S.animo.map((x) => [x.fecha, hs(x.fecha), x.energia])],
    'sueno-animo': ['Sueño vs. ánimo', 'Horas de sueño', 'Ánimo', S.animo.map((x) => [x.fecha, hs(x.fecha), x.animo])],
    'energia-rend': ['Energía vs. rendimiento en el gym', 'Energía', 'Rendimiento %', rend.map((x) => [x.fecha, delDia(S, 'animo', x.fecha)?.energia, x.v])],
    'pasos-sueno': ['Pasos vs. sueño de esa noche', 'Pasos', 'Horas de sueño', S.pasos.map((x) => [x.fecha, x.pasos, hs(masDias(x.fecha, 1))])],
  };
  const [tit, lx, ly, datos] = REL[rel], pts = datos.filter((x) => x[1] != null && x[2] != null).sort((p, q) => (p[0] < q[0] ? -1 : 1)).map(([fe, x, y]) => ({ x, y, l: fLarga(fe) })), c = pearson(pts);
  return `<div class="chips filtro"><button class="chip${sem ? ' on' : ''}" data-a="re-rango" data-k="sem"><span>Semana</span></button><button class="chip${sem ? '' : ' on'}" data-a="re-rango" data-k="mes"><span>Mes</span></button></div>
  ${selMes(sem ? `${fCorta(desde)} al ${fCorta(hasta)}` : mesLargo(mesDe(ref)), 're-mover')}
  <section class="card"><table class="tabla resu"><thead><tr><th></th><td>${sem ? 'Semana' : 'Mes'}</td><td class="mut">vs. anterior</td></tr></thead><tbody>${f('Entrenamientos', a.entrenos, r.entrenos, '')}${f('Horas de gym', a.horas, r.horas, ' h', 1)}${f('Volumen', a.volumen, r.volumen, ' kg')}${f('Cardio', a.cardio, r.cardio, ' min')}${f('Sueño promedio', a.sueno, r.sueno, ' h', 1)}${f('Agua promedio', a.agua, r.agua, ' ml')}${f('Pasos promedio', a.pasos, r.pasos, '')}${f('Energía promedio', a.energia, r.energia, '', 1)}${f('Ánimo promedio', a.animo, r.animo, '', 1)}${f('Peso promedio', a.peso, r.peso, ' kg', 1)}</tbody></table><div class="difs"><span>Variación de peso <b>${signo(r.dPeso, 1, ' kg')}</b></span><span>Racha <b>${k.actual} ${k.actual === 1 ? 'semana' : 'semanas'}</b></span></div></section>
  <section class="card">${barras({ titulo: 'Horas de sueño', labels: lab, fmt: (v) => `${num(v, 1)} h`, fy: (v) => num(v, 1), series: [{ nombre: 'Sueño', color: 'var(--c3)', vals: ds.map(hs) }], h: 130 })}${barras({ titulo: 'Rendimiento en el gym', labels: lab, fmt: (v) => `${num(v)}%`, series: [{ nombre: 'Rendimiento', color: 'var(--c1)', vals: ds.map((x) => rd[x] ?? null) }], h: 130 })}<small class="mut">Rendimiento = volumen de la sesión respecto de tu promedio con esa rutina (100% = lo habitual).</small></section>
  <section class="card"><label class="f"><span class="lab">Relación</span><select data-c="re-rel">${Object.entries(REL).map(([k2, v]) => `<option value="${k2}"${k2 === rel ? ' selected' : ''}>${v[0]}</option>`).join('')}</select></label>${dispersion({ titulo: tit, pts, lx, ly, fx: (v) => num(v, 1), color: 'var(--c0)' })}${c != null && pts.length >= 5 ? `<p class="sub">${relTxt(c)} (${pts.length} días con ambos datos).</p>` : ''}</section>`;
}
const hs = (f) => { const x = delDia(st.S, 'sueno', f); return x ? horasSueno(x) : null; };
const relTxt = (c) => (Math.abs(c) < 0.2 ? 'Por ahora no se ve una relación clara' : `Relación ${Math.abs(c) < 0.4 ? 'débil' : Math.abs(c) < 0.7 ? 'moderada' : 'fuerte'} y ${c > 0 ? 'positiva: cuando uno sube, el otro también' : 'negativa: cuando uno sube, el otro baja'}`);

acciones({
  medida: (d) => formMedida(d.id),
  'med-sel': (d) => { medSel = d.k; render(); },
  'peso-obj': () => form({ titulo: 'Peso objetivo', campos: [{ k: 'kg', l: 'Objetivo (kg)', t: 'dec', v: st.S.cfg.pesoObjetivo }], guardar: (o) => commit((S) => { S.cfg.pesoObjetivo = o.kg || null; }) }),
  'ha-dia': (d) => { const n = masDias(dia, +d.d); if (n <= hoy()) { dia = n; render(); } },
  'ha-agua': (d) => sumarAgua(+d.ml, dia),
  'ha-agua-menos': () => { let x; commit((S) => { const i = S.agua.findLastIndex((y) => y.fecha === dia); [x] = S.agua.splice(i, 1); }); toast(`−${num(x.ml)} ml`); },
  'su-check': (d) => commit((S) => { const i = S.supTomas.findIndex((t) => t.fecha === dia && t.sup === d.id); if (i >= 0) S.supTomas.splice(i, 1); else S.supTomas.push({ id: uid(), fecha: dia, sup: d.id }); }),
  'su-edit': (d) => { const s = st.S.suplementos.find((x) => x.id === d.id); form({ titulo: s ? 'Editar suplemento' : 'Nuevo suplemento', campos: [{ k: 'nombre', l: 'Nombre', v: s?.nombre, req: 1, ph: 'Ej.: Creatina' }], guardar: (o) => guardarFila('suplementos', d.id, o), borrar: s && (() => borrarFila('suplementos', d.id)) }); },
  'fo-pose': (d) => { pose = d.k; cmp = [null, null]; render(); },
  'fo-cmp': (d, el) => { cmp[+d.n] = el.value; render(); },
  'fo-nueva': (d, el) => {
    const file = el.files[0];
    if (!file) return;
    form({ titulo: `Foto de ${POSES[pose].toLowerCase()}`, campos: [{ k: 'fecha', l: 'Fecha', t: 'fecha', v: hoy() }], guardar: async (o) => {
      try {
        const f = { id: uid(), fecha: o.fecha || hoy(), pose, blob: await achicar(file) };
        await fotos.guardar(f);
        cache = [...(cache || []), f].sort(porFecha);
        toast('Foto guardada');
        render();
      } catch { toast('No se pudo guardar esa imagen'); }
    } });
  },
  'fo-ver': (d) => { const f = cache.find((x) => x.id === d.id); sheet(`${POSES[f.pose]} · ${fCorta(f.fecha)}`, `<img class="foto" src="${url(f)}" alt=""><button class="btn texto rojo ancho" data-a="fo-borrar" data-id="${f.id}" data-x>Borrar foto</button>`); },
  'fo-borrar': async (d) => { if (!(await confirmar('Borrar foto', 'La foto se borra de este dispositivo y no se puede recuperar.'))) return; await fotos.borrar(d.id); cache = cache.filter((x) => x.id !== d.id); render(); },
  're-rango': (d) => { rango = d.k; render(); },
  're-mover': (d) => { ref = rango === 'sem' ? masDias(ref, d.d * 7) : masMes(mesDe(ref), +d.d) + '-15'; render(); },
  're-rel': (d, el) => { rel = el.value; render(); },
});
