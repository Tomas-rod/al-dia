// Entrenamiento en curso: series, descanso automático, récords y cierre.
import { $, esc, num, hoy, uid, parseDec, reloj, fCorta, fRelativa, durTxt } from './util.js';
import { st, commit, guardar, render } from './store.js';
import { acciones, ic, toast, confirmar, form, vacio, sheet } from './ui.js';
import { ejercicio, TIPOS } from './catalogo.js';
import { ultimaVez, sugerencia, volSesion, seriesSesion, prsSesion, rutinaDe } from './calc.js';
import { elegirEjercicio, miniBtn } from './ejercicios.js';

const serieNueva = (tipo = 'efectiva') => ({ kg: null, reps: null, rir: null, rpe: null, tipo, ok: false });
const itemNuevo = (i) => ({ ej: i.ej, notas: i.notas || '', descanso: i.descanso || 90, objetivo: { series: i.series || 3, min: i.min || 8, max: i.max || 12 }, series: Array.from({ length: i.series || 3 }, () => serieNueva()) });
let vistos = new Set(); // récords ya anunciados en esta sesión

export function empezar(rutinaId) {
  if (st.S.enCurso) { toast('Ya tenés un entrenamiento en curso'); location.hash = '#/entreno/curso'; return; }
  const r = st.S.rutinas.find((x) => x.id === rutinaId);
  vistos = new Set();
  st.S.enCurso = { id: uid(), fecha: hoy(), inicio: Date.now(), dur: 0, rutina: r?.id || '', rutinaNombre: r?.nombre || 'Libre', color: r?.color ?? null, sensacion: null, notas: '', items: (r?.items || []).map(itemNuevo) };
  guardar();
  audio();
  pantallaActiva();
  if (location.hash === '#/entreno/curso') render(); else location.hash = '#/entreno/curso';
}
export function editarSesion(id) {
  if (st.S.enCurso) { toast('Terminá primero el entrenamiento en curso'); return; }
  const s = st.S.sesiones.find((x) => x.id === id);
  st.S.enCurso = { ...structuredClone(s), editando: true };
  vistos = new Set(prsSesion(st.S, st.S.enCurso).map((p) => p.ej + p.t));
  guardar();
  location.hash = '#/entreno/curso';
}

const kgTxt = (n) => (n == null ? '' : num(n, 2).replace(/\./g, ''));
const serieTxt = (s) => `${s.kg ? `${num(s.kg, 2)} × ` : ''}${s.reps ?? '–'}`;

export function vistaCurso() {
  const S = st.S, c = S.enCurso;
  if (!c) {
    const r = rutinaDe(S, hoy());
    return vacio(r ? `Hoy toca ${r.nombre}.` : 'No hay un entrenamiento en curso.', `${r ? `<button class="btn" data-a="empezar" data-id="${r.id}">${ic('play')} Empezar</button>` : ''}<button class="btn sec" data-a="empezar">Entrenamiento libre</button>`);
  }
  const esf = S.cfg.esfuerzo, ek = esf.toLowerCase();
  return `<section class="card curso-h"><div class="entre"><div><h2 class="sin">${esc(c.rutinaNombre)}</h2><small class="mut">${c.editando ? `Editando la sesión del ${fCorta(c.fecha)}` : c.fecha === hoy() ? 'En curso' : `Empezado el ${fCorta(c.fecha)}`}</small></div><b class="crono" ${c.editando ? '' : 'data-crono'}>${c.editando ? durTxt(c.dur) : reloj((Date.now() - c.inicio) / 1000)}</b></div></section>
  ${c.items.map((it, i) => {
    const e = ejercicio(S, it.ej), u = ultimaVez(S, it.ej, c.id), sg = c.editando ? null : sugerencia(S, it.ej, it.objetivo), o = it.objetivo, uef = u?.series.filter((x) => x.tipo !== 'calentamiento') || [];
    return `<section class="card ejer"><header class="card-h">${miniBtn(it.ej)}<div class="ej-nom"><h2>${esc(e.nombre)}</h2><small class="mut">${o ? `${o.series} × ${o.min}–${o.max} · ` : ''}descanso ${reloj(it.descanso)}</small></div><button class="ibtn" data-a="cu-menu" data-i="${i}" aria-label="Opciones de ${esc(e.nombre)}">⋯</button></header>
    ${u ? `<p class="ultima"><span>La última vez (${fRelativa(u.fecha)})</span> ${u.series.map((s) => `<b${s.tipo === 'calentamiento' ? ' class="mut"' : ''}>${serieTxt(s)}</b>`).join(' · ')}</p>` : '<p class="ultima"><span>Primera vez con este ejercicio</span></p>'}
    ${sg ? `<p class="sug">${ic('arriba')}<span>Completaste el rango: probá con <b>${num(sg.hasta, 2)} kg</b> (+${num(sg.inc, 1)})</span></p>` : ''}
    ${it.notas ? `<p class="nota">${esc(it.notas)}</p>` : ''}
    <div class="series"><div class="s-fila s-cab"><span>Tipo</span><span>kg</span><span>Reps</span><span>${esf}</span><span></span></div>${(() => {
      let k = 0; // el valor sugerido sigue a las series efectivas de la última vez
      return it.series.map((s, j) => {
        const prev = s.tipo === 'calentamiento' ? null : uef[Math.min(k++, uef.length - 1)];
        const phk = s.tipo === 'calentamiento' ? '' : sg ? kgTxt(sg.hasta) : kgTxt(prev?.kg), phr = s.tipo === 'calentamiento' ? '' : sg ? o.min : prev?.reps ?? '';
        const at = `data-c="cu-val" data-i="${i}" data-j="${j}"`;
        return `<div class="s-fila${s.ok ? ' ok' : ''}${s.tipo === 'calentamiento' ? ' cal' : ''}"><select ${at} data-k="tipo" aria-label="Tipo de serie ${j + 1}">${Object.entries(TIPOS).map(([t, n]) => `<option value="${t}"${t === s.tipo ? ' selected' : ''}>${n}</option>`).join('')}</select><input inputmode="decimal" autocomplete="off" ${at} data-k="kg" value="${kgTxt(s.kg)}" placeholder="${phk}" aria-label="Peso serie ${j + 1}"><input inputmode="numeric" autocomplete="off" ${at} data-k="reps" value="${s.reps ?? ''}" placeholder="${phr}" aria-label="Repeticiones serie ${j + 1}"><input inputmode="decimal" autocomplete="off" ${at} data-k="${ek}" value="${kgTxt(s[ek])}" placeholder="–" aria-label="${esf} serie ${j + 1}"><button class="check${s.ok ? ' on' : ''}" data-a="cu-ok" data-i="${i}" data-j="${j}" aria-pressed="${s.ok}" aria-label="Serie ${j + 1} completada">${ic('ok')}</button></div>`;
      }).join('');
    })()}</div>
    <div class="fila-mini"><button class="mini" data-a="cu-serie" data-i="${i}" data-d="1">${ic('mas')} Serie</button>${it.series.length ? `<button class="mini" data-a="cu-serie" data-i="${i}" data-d="-1">${ic('menos')} Serie</button>` : ''}</div></section>`;
  }).join('')}
  <button class="btn sec ancho" data-a="cu-agregar">${ic('mas')} Agregar ejercicio</button>
  <label class="f card"><span class="lab">Notas de la sesión</span><textarea rows="2" data-c="cu-nota" placeholder="Cómo te fue, molestias, ajustes…">${esc(c.notas)}</textarea></label>
  <button class="btn ancho" data-a="cu-fin">${c.editando ? 'Guardar cambios' : 'Finalizar entrenamiento'}</button>
  <button class="btn texto rojo ancho" data-a="cu-desc">${c.editando ? 'Cancelar edición' : 'Descartar'}</button>`;
}

const PRT = { peso: (p) => `mejor peso, ${num(p.v, 2)} kg`, rm: (p) => `1RM estimado, ${num(p.v, 1)} kg`, reps: (p) => `${p.v} repeticiones${p.kg ? ` con ${num(p.kg, 2)} kg` : ''}` };
export const prTxt = (p) => PRT[p.t](p);

function completar(i, j) {
  const c = st.S.enCurso, it = c.items[i], s = it.series[j];
  if (s.ok) { s.ok = false; guardar(); render(); return; }
  // Campos vacíos: se toma lo sugerido (la última vez o la sobrecarga propuesta).
  const fila = document.querySelector(`.s-fila [data-i="${i}"][data-j="${j}"][data-k="kg"]`).parentElement;
  for (const k of ['kg', 'reps']) if (s[k] == null) { const v = parseDec(fila.querySelector(`[data-k="${k}"]`).placeholder); if (v != null) s[k] = v; }
  if (!s.reps) { toast('Cargá las repeticiones'); fila.querySelector('[data-k="reps"]').focus(); return; }
  s.ok = true;
  guardar();
  const nuevos = prsSesion(st.S, c).filter((p) => p.ej === it.ej && !vistos.has(p.ej + p.t + p.v));
  // Sólo se anuncia lo que logró esta serie.
  const propios = nuevos.filter((p) => (p.t === 'peso' ? p.v === s.kg : p.t === 'reps' ? p.v === s.reps && (p.kg || 0) === (s.kg || 0) : true));
  nuevos.forEach((p) => vistos.add(p.ej + p.t + p.v));
  if (!c.editando) descanso(it.descanso, ejercicio(st.S, it.ej).nombre);
  render();
  if (propios.length && s.tipo !== 'calentamiento') {
    toast(`¡Nuevo récord! ${ejercicio(st.S, it.ej).nombre}: ${prTxt(propios[0])}`, { clase: 'record', ms: 4500 });
    navigator.vibrate?.([80, 60, 80]);
  }
}

// ── Descanso ──
let fin = 0, total = 0, ctx;
const audio = () => { try { ctx ||= new AudioContext(); ctx.resume(); } catch { /* sin audio */ } };
function pitido() {
  if (!ctx) return;
  try {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = 880; g.gain.setValueAtTime(0.2, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.6);
  } catch { /* sin audio */ }
}
function descanso(seg) { audio(); total = seg; fin = Date.now() + seg * 1000; pintarDescanso(); }
function pintarDescanso() {
  const b = $('#descanso');
  if (!fin) { b.hidden = true; document.body.classList.remove('descansando'); return; }
  const r = Math.ceil((fin - Date.now()) / 1000);
  if (r <= 0) {
    const tarde = r < -3; // la app estuvo en segundo plano
    fin = 0;
    navigator.vibrate?.([300, 120, 300, 120, 300]);
    if (!tarde) pitido();
    toast('Descanso terminado', { clase: 'record' });
    return pintarDescanso();
  }
  if (b.hidden) {
    b.innerHTML = `<div class="d-txt"><small>Descanso</small><b></b></div><button class="mini" data-a="cu-desc-mas" data-s="-15">−15</button><button class="mini" data-a="cu-desc-mas" data-s="15">+15</button><button class="mini" data-a="cu-desc-mas" data-s="0">Saltar</button><div class="barra"><i></i></div>`;
    b.hidden = false;
    document.body.classList.add('descansando');
  }
  b.querySelector('b').textContent = reloj(r);
  b.querySelector('i').style.width = `${Math.min(100, (r / total) * 100)}%`;
}
export function latido() {
  if (st.bloqueada) return;
  if (fin) pintarDescanso();
  const c = st.S.enCurso, k = $('[data-crono]');
  if (c && k) k.textContent = reloj((Date.now() - c.inicio) / 1000);
}
// Mantener la pantalla encendida mientras se entrena (si el navegador lo permite).
let lock;
export async function pantallaActiva() {
  if (!st.S.enCurso || st.S.enCurso.editando || document.hidden || lock || !navigator.wakeLock) return;
  try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch { /* no disponible */ }
}
const soltarPantalla = () => { lock?.release(); fin = 0; pintarDescanso(); };

// ── Cierre ──
function finalizar() {
  const c = st.S.enCurso, n = seriesSesion(c), hechas = c.items.some((i) => i.series.some((s) => s.ok));
  if (!hechas) { toast('Marcá al menos una serie como completada'); return; }
  const dur = c.editando ? c.dur : Math.max(1, Math.round((Date.now() - c.inicio) / 60000)), prs = prsSesion(st.S, c);
  form({
    titulo: c.editando ? 'Guardar cambios' : 'Resumen del entrenamiento', ok: 'Guardar entrenamiento',
    pre: `<div class="tres"><div class="kpi"><span>Duración</span><b>${durTxt(dur)}</b></div><div class="kpi"><span>Volumen</span><b>${num(volSesion(c))} kg</b></div><div class="kpi"><span>Series</span><b>${n}</b></div></div>${prs.length ? `<div class="card plano"><h2>Nuevos récords</h2><ul class="lista">${prs.map((p) => `<li><span><b>${esc(ejercicio(st.S, p.ej).nombre)}</b><small>${prTxt(p)}</small></span></li>`).join('')}</ul></div>` : ''}`,
    campos: [
      { k: 'sensacion', l: '¿Cómo te sentiste?', t: 'escala', v: c.sensacion ?? '', ay: '1 = muy mal · 5 = muy bien' },
      { k: 'dur', l: 'Duración (minutos)', t: 'int', v: dur },
      { k: 'notas', l: 'Notas', t: 'area', v: c.notas },
    ],
    guardar: (o) => {
      commit((S) => {
        const s = { ...c, ...o, dur: o.dur || dur, items: c.items.map((i) => ({ ...i, series: i.series.filter((x) => x.ok) })).filter((i) => i.series.length) };
        delete s.editando;
        const k = S.sesiones.findIndex((x) => x.id === s.id);
        if (k >= 0) { delete s.demo; S.sesiones[k] = s; } else S.sesiones.push(s);
        S.enCurso = null;
      });
      soltarPantalla();
      location.hash = '#/hoy';
      toast(prs.length && !c.editando ? `Guardado con ${prs.length} ${prs.length === 1 ? 'récord nuevo' : 'récords nuevos'}` : 'Entrenamiento guardado');
    },
  });
}

function menu(i) {
  const c = st.S.enCurso, it = c.items[i];
  sheet(ejercicio(st.S, it.ej).nombre, `<div class="opciones"><button data-o="rep" data-x>${ic('cambio')} Reemplazar ejercicio</button><button data-o="nota" data-x>${ic('lapiz')} Nota y descanso</button>${i ? `<button data-o="sub" data-x>${ic('arriba')} Subir</button>` : ''}${i < c.items.length - 1 ? `<button data-o="baj" data-x>${ic('abajo')} Bajar</button>` : ''}<button data-o="del" data-x class="rojo">${ic('basura')} Quitar ejercicio</button></div>`, (d) => {
    const mover = (n) => commit(() => { c.items.splice(i + n, 0, c.items.splice(i, 1)[0]); });
    const F = {
      rep: () => elegirEjercicio('Reemplazar por', (ej) => commit(() => { it.ej = ej; it.notas = ''; it.series = it.series.map((s) => serieNueva(s.tipo)); })),
      nota: () => form({ titulo: 'Nota y descanso', campos: [{ k: 'notas', l: 'Nota', t: 'area', v: it.notas, ph: 'Agarre, altura del asiento…' }, { k: 'descanso', l: 'Descanso (segundos)', t: 'int', v: it.descanso }], guardar: (o) => commit(() => { it.notas = o.notas; it.descanso = o.descanso || 90; }) }),
      sub: () => mover(-1), baj: () => mover(1),
      del: () => { let x; commit(() => { [x] = c.items.splice(i, 1); }); toast('Ejercicio quitado', { accion: 'Deshacer', f: () => commit(() => c.items.splice(i, 0, x)) }); },
    };
    d.querySelectorAll('[data-o]').forEach((b) => { b.onclick = () => setTimeout(F[b.dataset.o]); });
  });
}

acciones({
  'cu-val': (d, el) => {
    const s = st.S.enCurso.items[+d.i].series[+d.j];
    if (d.k === 'tipo') { s.tipo = el.value; guardar(); render(); return; }
    const v = parseDec(el.value);
    s[d.k] = d.k === 'reps' && v != null ? Math.round(v) : v;
    if (v == null) el.value = '';
    guardar();
  },
  'cu-ok': (d) => completar(+d.i, +d.j),
  'cu-serie': (d) => commit((S) => {
    const ss = S.enCurso.items[+d.i].series, u = ss.at(-1);
    if (+d.d < 0) ss.pop(); else ss.push({ ...serieNueva(u?.tipo), kg: u?.kg ?? null });
  }),
  'cu-menu': (d) => menu(+d.i),
  'cu-agregar': () => elegirEjercicio('Agregar ejercicio', (ej) => commit((S) => S.enCurso.items.push(itemNuevo({ ej, series: 3, min: 8, max: 12 })))),
  'cu-nota': (d, el) => { st.S.enCurso.notas = el.value; guardar(); },
  'cu-fin': finalizar,
  'cu-desc': async () => {
    const c = st.S.enCurso;
    if (!c.editando && !(await confirmar('Descartar entrenamiento', 'Se pierde lo que cargaste en esta sesión.', 'Descartar'))) return;
    commit((S) => { S.enCurso = null; });
    soltarPantalla();
    location.hash = c.editando ? '#/entreno/progresion' : '#/hoy';
  },
  'cu-desc-mas': (d) => { if (+d.s) fin = Math.max(Date.now() + 1000, fin + d.s * 1000); else fin = 0; if (fin) total = Math.max(total, (fin - Date.now()) / 1000); pintarDescanso(); },
});
