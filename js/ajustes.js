import { esc, num, hoy, fRelativa } from './util.js';
import { st, commit, fotos, render, hayCuenta, usuario, bloquear, renovarSesion, importarTodo, sellarBackup, borrarTodo } from './store.js';
import { leerBackup, hojaCrear, hojaCambiar, hojaQuitar } from './ingreso.js';
import { acciones, ic, form, toast, confirmar, sheet } from './ui.js';
import { aExcel, deExcel, aJSON, descargar, entregar } from './backup.js';
import { cargarDemo, borrarDemo } from './demo.js';
import { permiso, pedirPermiso, calendarioICS, DIAS_OPS } from './avisos.js';
import { olvidarFotos } from './salud.js';

export const aplicarTema = () => { const t = st.S.cfg.tema; if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  const m = document.querySelector('meta[name=theme-color]');
  if (m) m.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
};
const item = (t, det, a, extra = '') => `<li><button class="li-main" data-a="${a}" ${extra}><span><b>${t}</b>${det ? `<small>${det}</small>` : ''}</span>${ic('der', 'mut')}</button></li>`;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
let evInst = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); evInst = e; if (location.hash === '#/ajustes') render(); });

export function vistaAjustes() {
  const C = st.S.cfg, A = C.avisos, p = permiso(), est = (on, t) => (on ? t : 'Apagado');
  return `<a class="volver" href="#/hoy">${ic('izq')} Hoy</a>
  ${instalada ? '' : `<section class="card"><h2>Instalar en el celular</h2>${evInst ? `<button class="btn ancho" data-a="aj-instalar">Instalar Al día</button>` : `<p class="sub">${ios ? 'En Safari: Compartir → “Agregar a inicio”.' : 'En Chrome: menú ⋮ → “Instalar app” o “Agregar a la pantalla principal”.'}</p>`}</section>`}
  <section class="card"><h2>Apariencia</h2><div class="chips">${[['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Negro']].map(([k, t]) => `<button class="chip${C.tema === k ? ' on' : ''}" data-a="aj-tema" data-k="${k}"><span>${t}</span></button>`).join('')}</div></section>
  <section class="card"><h2>Metas</h2><ul class="lista">${item('Metas diarias y semanales', `${num(C.metaAgua)} ml de agua · ${num(C.metaPasos)} pasos · ${num(C.metaSueno, 1)} h de sueño · ${C.metaSemanal} entrenamientos`, 'aj-metas')}${item('Esfuerzo por serie', C.esfuerzo, 'aj-esf')}</ul></section>
  <section class="card"><h2>Notificaciones</h2>${p === 'granted' ? '<p class="sub">Permiso activado.</p>' : p === 'denied' ? '<p class="sub">Están bloqueadas para esta app: activalas desde los ajustes del navegador o del teléfono.</p>' : p === 'no' ? `<p class="sub">${ios ? 'En iPhone funcionan después de agregar la app a la pantalla de inicio.' : 'Este navegador no permite notificaciones.'}</p>` : '<button class="btn ancho" data-a="aj-permiso">Activar notificaciones</button>'}
  <ul class="lista">${item('Vencimientos', est(A.venc.on, `El día anterior a las ${esc(A.venc.hora)}`), 'aj-av', 'data-k="venc"')}${item('Entrenar', est(A.entreno.on, `Los días de rutina a las ${esc(A.entreno.hora)}`), 'aj-av', 'data-k="entreno"')}${item('Tomar agua', est(A.agua.on, `Cada ${A.agua.cada} h, de ${esc(A.agua.desde)} a ${esc(A.agua.hasta)}`), 'aj-av', 'data-k="agua"')}${item('Pesarse', est(A.peso.on, `${DIAS_OPS[A.peso.dia - 1]?.[1] || 'Lu'} a las ${esc(A.peso.hora)}`), 'aj-av', 'data-k="peso"')}</ul>
  <button class="btn sec ancho" data-a="aj-ics">Pasar los avisos a mi calendario</button><small class="mut">Con la app cerrada, el teléfono puede demorar o no mostrar los avisos (en iPhone no los muestra). Para que suenen siempre, pasalos al calendario: los vencimientos avisan el día anterior y se repiten todos los meses.</small></section>
  <section class="card"><h2>Seguridad</h2>${hayCuenta() ? `<p class="sub">Entraste como <b>${esc(usuario())}</b>. Los datos están cifrados en este dispositivo.</p><ul class="lista">${item('Pedir contraseña', BLOQ.find(([m]) => m === C.bloqueo)?.[1] || `Después de ${C.bloqueo} min`, 'se-tiempo')}${item('Bloquear ahora', '', 'se-bloquear')}${item('Cambiar contraseña', '', 'se-cambiar')}${item('Quitar contraseña', '', 'se-quitar')}</ul>` : `<p class="sub">Protegé la app con usuario y contraseña. Los datos quedan cifrados en este dispositivo.</p><button class="btn ancho" data-a="se-crear">Crear usuario y contraseña</button>`}</section>
  <section class="card"><h2>Backup</h2><p class="sub">Tus datos están sólo en este dispositivo. Para pasarlos a otro celular, exportá el JSON e importalo allá. ${C.ultimoBackup ? `Último: ${fRelativa(C.ultimoBackup)}.` : 'Todavía no exportaste ninguno.'}</p><ul class="lista">${item('Exportar JSON', hayCuenta() ? 'Completo, con fotos, protegido con tu contraseña' : 'Completo, con fotos', 'aj-json')}${item('Exportar Excel', hayCuenta() ? 'Todas las tablas, sin fotos ni contraseña' : 'Todas las tablas, sin fotos', 'aj-xlsx')}</ul><label class="btn sec ancho">Importar JSON o Excel<input type="file" accept=".json,.xlsx,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden data-c="aj-importar"></label></section>
  <section class="card"><h2>Datos</h2><ul class="lista">${item('Cómo usar', 'Los 4 pasos para empezar', 'aj-ayuda')}${C.demo ? item('Borrar datos de ejemplo', 'Conserva lo que cargaste vos', 'demo-borrar') : item('Cargar datos de ejemplo', 'Se suman a los tuyos y se pueden borrar después', 'demo-cargar')}${item('<span class="rojo">Borrar todo</span>', 'Datos, fotos y ajustes', 'aj-todo')}</ul></section>
  <p class="mut centro cred">Ilustraciones de ejercicios: <a href="https://github.com/bryllim/workout-guide" target="_blank" rel="noopener">Workout Guide</a> (Bryl Lim), basadas en <a href="https://github.com/everkinetic/data" target="_blank" rel="noopener">Everkinetic</a>, con cambios. <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>.</p>`;
}

export function bienvenida() {
  const P = [['Cargá el sueldo', 'En Plata → Presupuesto, agregá tu ingreso con el día y el monto.'], ['Separá el ahorro', 'Elegí qué % del sueldo guardás primero. La app calcula el monto.'], ['Armá la rutina', 'En Entreno elegí una plantilla o creá la tuya y asignale días.'], ['Registrá el día', 'Con el botón + cargás un gasto, agua, peso o entrenamiento en segundos.']];
  sheet('Cómo usar', `<ol class="pasos">${P.map(([t, d]) => `<li><div><b>${t}</b><span>${d}</span></div></li>`).join('')}</ol>${st.S.cfg.demo ? '<p class="sub">La app viene con datos de ejemplo para que la recorras. Los borrás cuando quieras desde Hoy.</p>' : ''}<button class="btn ancho" data-x>Empezar</button>`, (d) => { d.alCerrar = () => { st.S.cfg.bienvenida = true; commit(); }; });
}

const BLOQ = [[0, 'Cada vez que la abro'], [15, 'Después de 15 minutos sin usarla'], [60, 'Después de 1 hora'], [1440, 'Después de 1 día'], [10080, 'Después de 1 semana']];
const nombre = (e) => `aldia-backup-${hoy()}.${e}`;
acciones({
  'aj-tema': (d) => { commit((S) => { S.cfg.tema = d.k; }); aplicarTema(); },
  'aj-metas': () => { const C = st.S.cfg; form({ titulo: 'Metas', campos: [{ k: 'metaAgua', l: 'Agua (ml)', t: 'int', v: C.metaAgua, req: 1, medio: 1 }, { k: 'metaPasos', l: 'Pasos', t: 'int', v: C.metaPasos, req: 1, medio: 1 }, { k: 'metaSueno', l: 'Sueño (h)', t: 'dec', v: C.metaSueno, req: 1, medio: 1 }, { k: 'metaSemanal', l: 'Entrenos por semana', t: 'int', v: C.metaSemanal, req: 1, medio: 1 }], validar: (o) => (o.metaSemanal > 14 ? 'Son demasiados entrenamientos por semana.' : o.metaSueno > 24 ? 'Revisá las horas de sueño.' : null), guardar: (o) => commit((S) => Object.assign(S.cfg, o)) }); },
  'aj-esf': () => form({ titulo: 'Esfuerzo por serie', campos: [{ k: 'esfuerzo', l: 'Cómo lo medís', t: 'chips', ops: [['RIR', 'RIR (reps en reserva)'], ['RPE', 'RPE (1 a 10)']], v: st.S.cfg.esfuerzo }], guardar: (o) => commit((S) => { S.cfg.esfuerzo = o.esfuerzo; }) }),
  'aj-av': (d) => {
    const a = st.S.cfg.avisos[d.k], on = { k: 'on', l: 'Activado', t: 'switch', v: a.on }, hora = { k: 'hora', l: 'Hora', t: 'hora', v: a.hora };
    const campos = { venc: [on, hora], entreno: [on, hora], agua: [on, { k: 'cada', l: 'Cada cuántas horas', t: 'int', v: a.cada, req: 1 }, { k: 'desde', l: 'Desde', t: 'hora', v: a.desde, medio: 1 }, { k: 'hasta', l: 'Hasta', t: 'hora', v: a.hasta, medio: 1 }], peso: [on, { k: 'dia', l: 'Día', t: 'chips', ops: DIAS_OPS, v: a.dia }, hora] }[d.k];
    form({ titulo: { venc: 'Vencimientos', entreno: 'Entrenar', agua: 'Tomar agua', peso: 'Pesarse' }[d.k], campos, guardar: (o) => commit(() => { for (const k of Object.keys(o)) if (o[k] === '' || o[k] == null) delete o[k]; if (o.dia) o.dia = +o.dia; Object.assign(a, o); }) });
  },
  'aj-permiso': async () => { const r = await pedirPermiso(); toast(r === 'granted' ? 'Notificaciones activadas' : 'No se activaron'); render(); },
  'aj-ics': () => { const b = calendarioICS(st.S); if (b) descargar(b, 'aldia-avisos.ics'); else toast('No hay avisos activos para pasar'); },
  'aj-instalar': async () => { await evInst?.prompt(); evInst = null; render(); },
  'aj-json': async () => {
    try {
      const txt = await sellarBackup(await (await aJSON(st.S, await fotos.todas())).text());
      if (!(await entregar(new Blob([txt], { type: 'application/json' }), nombre('json')))) return;
      commit((S) => { S.cfg.ultimoBackup = hoy(); });
      toast('Backup exportado');
    } catch { toast('No se pudo exportar'); }
  },
  'se-crear': () => hojaCrear(() => { render(); toast('Listo: la app quedó protegida'); }),
  'se-cambiar': () => hojaCambiar(usuario(), () => toast('Contraseña cambiada')),
  'se-quitar': () => hojaQuitar(() => { render(); toast('Contraseña quitada'); }),
  'se-bloquear': () => bloquear(),
  'se-tiempo': () => form({ titulo: 'Pedir contraseña', campos: [{ k: 'm', l: 'Cuándo', t: 'select', ops: BLOQ, v: st.S.cfg.bloqueo }], guardar: (o) => { commit((S) => { S.cfg.bloqueo = +o.m; }); renovarSesion(); } }),
  'aj-xlsx': () => { descargar(aExcel(st.S), nombre('xlsx')); toast('Excel descargado'); },
  'aj-importar': async (d, el) => {
    const f = el.files[0];
    el.value = '';
    if (!f) return;
    try {
      const xl = /\.xlsx$/i.test(f.name), r = xl ? { estado: await deExcel(await f.arrayBuffer(), st.S) } : await leerBackup(await f.text());
      if (!r) return;
      if (!(await confirmar('Importar backup', xl ? 'Las tablas del Excel reemplazan a las actuales. Las fotos no cambian.' : 'Los datos y las fotos del archivo reemplazan todo lo que hay en este dispositivo.', 'Importar'))) return;
      r.estado.cfg.bienvenida = true;
      await importarTodo(r.estado, r.fotos, r.otra);
      olvidarFotos();
      render();
      aplicarTema();
      toast('Backup importado');
    } catch (e) { toast(e.message || 'No se pudo leer el archivo', { ms: 4000 }); }
  },
  'aj-ayuda': bienvenida,
  'demo-borrar': async () => { if (!(await confirmar('Borrar datos de ejemplo', 'Se borran sólo los datos de ejemplo. Lo que cargaste o editaste vos queda.'))) return; commit(borrarDemo); toast('Datos de ejemplo borrados'); },
  'demo-cargar': () => { commit((S) => cargarDemo(S)); toast('Datos de ejemplo cargados'); },
  'aj-todo': async () => {
    if (!(await confirmar('Borrar todo', 'Se borran todos tus datos, fotos, ajustes y la contraseña de este dispositivo. No se puede deshacer: exportá un backup antes.', 'Borrar todo'))) return;
    await borrarTodo();
    location.reload();
  },
});
