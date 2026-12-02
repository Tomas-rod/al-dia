// Biblioteca: buscador/selector y alta de ejercicios propios.
import { esc, uid } from './util.js';
import { st, commit } from './store.js';
import { acciones, ic, sheet, form, toast, confirmar } from './ui.js';
import { GRUPOS, EQUIPOS, BASE, todos, ejercicio } from './catalogo.js';

const CON_IMG = new Set(BASE.map((e) => e.id));
const src = (id, n) => `img/ej/${id}-${n}.svg`;
const img = (id, n = 1, alt = '') => `<img src="${src(id, n)}" alt="${esc(alt)}" loading="lazy" decoding="async">`;
// Miniatura decorativa (el nombre va al lado) y miniatura que abre el detalle.
export const mini = (id) => (CON_IMG.has(id) ? `<span class="ej-img">${img(id)}</span>` : `<span class="ej-img sin">${ic('entreno')}</span>`);
export const miniBtn = (id) => (CON_IMG.has(id) ? `<button type="button" class="ej-img" data-a="ej-ver" data-id="${id}" aria-label="Ver ${esc(nombreEj(id))}">${img(id)}</button>` : mini(id));
export const tira = (ids) => `<div class="tira">${ids.map((id) => `<figure>${miniBtn(id)}<figcaption>${esc(nombreEj(id))}</figcaption></figure>`).join('')}</div>`;
function ver(id) {
  const e = ejercicio(st.S, id);
  sheet(e.nombre, `<p class="sub">${GRUPOS.find((g) => g.id === e.grupo)?.nombre || ''} · ${EQUIPOS[e.equipo] || ''}</p><div class="ej-pasos"><figure>${img(id, 1, `${e.nombre}, posición 1`)}<figcaption>1</figcaption></figure><figure>${img(id, 2, `${e.nombre}, posición 2`)}<figcaption>2</figcaption></figure></div>`);
}

const sinAc = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export function formEjercicio(id, alGuardar, nombre = '') {
  const e = id && st.S.ejercicios.find((x) => x.id === id);
  form({
    titulo: e ? 'Editar ejercicio' : 'Nuevo ejercicio',
    campos: [
      { k: 'nombre', l: 'Nombre', v: e?.nombre || nombre, req: 1 },
      { k: 'grupo', l: 'Grupo muscular', t: 'select', ops: GRUPOS.map((g) => [g.id, g.nombre]), v: e?.grupo || 'pecho' },
      { k: 'equipo', l: 'Equipamiento', t: 'select', ops: Object.entries(EQUIPOS), v: e?.equipo || 'maquina' },
    ],
    guardar: (o) => {
      const nid = e?.id || uid();
      commit((S) => { if (e) { Object.assign(e, o); delete e.demo; } else S.ejercicios.push({ id: nid, ...o }); });
      alGuardar?.(nid);
      if (!alGuardar) toast('Ejercicio guardado');
    },
    borrar: e && (async () => {
      const usado = st.S.rutinas.some((r) => r.items.some((i) => i.ej === e.id)) || st.S.sesiones.some((s) => s.items.some((i) => i.ej === e.id));
      if (usado) { toast('No se puede borrar: está en rutinas o sesiones'); return; }
      if (await confirmar('Borrar ejercicio', `Se borra “${e.nombre}” de tu biblioteca.`)) commit((S) => { S.ejercicios = S.ejercicios.filter((x) => x.id !== e.id); });
    }),
  });
}
const filas = (q) => {
  const b = sinAc(q), xs = todos(st.S).filter((e) => !b || sinAc(`${e.nombre} ${EQUIPOS[e.equipo]} ${GRUPOS.find((g) => g.id === e.grupo)?.nombre}`).includes(b));
  return GRUPOS.map((g) => {
    const del = xs.filter((e) => e.grupo === g.id);
    return del.length ? `<h3>${g.nombre}</h3><div class="opciones">${del.map((e) => `<button type="button" data-ej="${esc(e.id)}">${mini(e.id)}<span>${esc(e.nombre)}</span><small class="mut">${EQUIPOS[e.equipo] || ''}</small></button>`).join('')}</div>` : '';
  }).join('') || '<p class="mut">No encontré ese ejercicio. Podés crearlo.</p>';
};
export function elegirEjercicio(titulo, f) {
  sheet(titulo, `<input type="search" placeholder="Buscar ejercicio, grupo o equipo" aria-label="Buscar ejercicio"><button type="button" class="agregar" data-nuevo>${ic('mas')} Crear ejercicio propio</button><div class="res">${filas('')}</div>`, (d, cerrar) => {
    const inp = d.querySelector('input'), res = d.querySelector('.res');
    inp.oninput = () => { res.innerHTML = filas(inp.value); };
    res.onclick = (e) => { const b = e.target.closest('[data-ej]'); if (b) { cerrar(); f(b.dataset.ej); } };
    d.querySelector('[data-nuevo]').onclick = () => { const n = inp.value; cerrar(); setTimeout(() => formEjercicio(null, f, n)); };
  });
}
export function biblioteca() {
  const S = st.S;
  return `<section class="card"><header class="card-h"><h2>Biblioteca</h2><small class="mut">${todos(S).length} ejercicios</small></header>${GRUPOS.map((g) => {
    const xs = todos(S).filter((e) => e.grupo === g.id);
    return `<details class="grupo"><summary>${g.nombre} <small class="mut">${xs.length}</small></summary><ul class="lista">${xs.map((e) => {
      const propio = S.ejercicios.includes(e);
      return `<li><button class="li-main ej-li" data-a="${propio ? 'ej-edit' : 'ej-ver'}" data-id="${esc(e.id)}">${mini(e.id)}<span><b>${esc(e.nombre)}</b><small>${EQUIPOS[e.equipo] || ''}${propio ? ' · propio' : ''}</small></span></button></li>`;
    }).join('')}</ul></details>`;
  }).join('')}<button class="agregar" data-a="ej-edit">${ic('mas')} Crear ejercicio propio</button></section>`;
}
export const nombreEj = (id) => ejercicio(st.S, id).nombre;
acciones({ 'ej-edit': (d) => formEjercicio(d.id), 'ej-ver': (d) => ver(d.id) });
