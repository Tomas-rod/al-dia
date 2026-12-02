import { $, $$ } from './util.js';
import { st, cargar, commit, flush, onRender, onBloquear, render } from './store.js';
import { ic, toast, centrarSubtab } from './ui.js';
import { vistaHoy } from './hoy.js';
import { vistaPlata } from './plata.js';
import { vistaTrabajo } from './trabajo.js';
import { vistaEntreno } from './entreno.js';
import { vistaSalud, olvidarFotos } from './salud.js';
import { vistaAjustes, aplicarTema, bienvenida } from './ajustes.js';
import { latido, pantallaActiva } from './curso.js';
import { cargarDemo } from './demo.js';
import { iniciarAvisos } from './avisos.js';
import { pedirIngreso, primeraVez } from './ingreso.js';

const VISTAS = { hoy: [vistaHoy, 'Hoy'], plata: [vistaPlata, 'Plata'], trabajo: [vistaTrabajo, 'Trabajo'], entreno: [vistaEntreno, 'Entreno'], salud: [vistaSalud, 'Salud'], ajustes: [vistaAjustes, 'Ajustes'] };
let rutaAnt = null;

function pintar() {
  const [v = 'hoy', sub, id] = location.hash.replace(/^#\//, '').split('/').filter(Boolean), k = VISTAS[v] ? v : 'hoy', [f, titulo] = VISTAS[k];
  const ruta = `${k}/${sub || ''}/${id || ''}`, y = scrollY, abiertos = ruta === rutaAnt ? $$('#vista details').map((d) => d.open) : null;
  $('#titulo').textContent = titulo;
  $('#vista').innerHTML = f(sub, id);
  if (abiertos) $$('#vista details').forEach((d, i) => { d.open = !!abiertos[i]; });
  $$('#nav a').forEach((a) => { if (a.dataset.v === k) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  $('#fab').hidden = k === 'ajustes' || (k === 'entreno' && sub === 'curso');
  document.title = `${titulo} · Al día`;
  centrarSubtab();
  const hm = $('.hm-s');
  if (hm) hm.scrollLeft = Math.max(0, (hm.scrollWidth - hm.clientWidth) * Math.min(1, new Date().getMonth() / 11));
  scrollTo(0, ruta === rutaAnt ? y : 0);
  rutaAnt = ruta;
}

async function iniciar() {
  let estado = 'lista';
  try { estado = await cargar(); } catch (e) { toast('Este navegador no permite guardar datos (¿modo privado?)', { ms: 6000 }); }
  actualizaciones();
  onRender(pintar);
  // Al bloquear se vacía lo que haya en pantalla y se vuelve a pedir la contraseña.
  onBloquear(() => {
    $$('dialog').forEach((d) => { d.alCerrar = null; d.close(); d.remove(); });
    $('#vista').replaceChildren();
    $('#descanso').hidden = true;
    olvidarFotos();
    pedirIngreso(() => { aplicarTema(); render(); });
  });
  if (estado === 'bloqueada') pedirIngreso(() => arrancar(false));
  else if (estado === 'nueva') primeraVez((r) => { if (r !== 'importada') cargarDemo(st.S); arrancar(true); });
  else arrancar(false);
}

// Busca versiones nuevas al abrir y al volver a la app, y recarga sola cuando no se está escribiendo.
function actualizaciones() {
  const sw = navigator.serviceWorker;
  if (!sw) return;
  const habia = !!sw.controller;
  let pendiente = false, reg;
  const recargar = async () => {
    if (!pendiente || document.hidden || st.S.enCurso || $('dialog[open]') || document.activeElement?.matches('input,textarea,select') || $$('#ingreso input').some((x) => x.value)) return;
    pendiente = false;
    await flush();
    location.reload();
  };
  sw.addEventListener('controllerchange', () => { if (habia) { pendiente = true; recargar(); } });
  sw.register('sw.js').then((r) => { reg = r; }).catch(() => {});
  sw.ready.then((r) => r.active?.postMessage('imgs'));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { recargar(); reg?.update().catch(() => {}); } });
  setInterval(recargar, 3000);
}

function arrancar(nueva) {
  aplicarTema();
  addEventListener('hashchange', render);
  document.addEventListener('error-guardado', () => toast('No se pudo guardar: falta espacio en el dispositivo', { ms: 6000 }));
  if (nueva) commit(); else render();
  if (!st.S.cfg.bienvenida) bienvenida();
  setInterval(latido, 500);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (st.bloqueada) return; pantallaActiva(); latido(); if (!$('dialog[open]') && !document.activeElement?.matches('input,textarea,select')) render(); } });
  pantallaActiva();
  navigator.storage?.persist?.();
  iniciarAvisos();
  // Accesos directos del ícono: #/hoy?gasto y #/hoy?agua
  const q = new URLSearchParams(location.search).get('a');
  if (['gasto', 'agua', 'peso'].includes(q)) { history.replaceState(null, '', location.pathname + '#/hoy'); const b = document.createElement('button'); b.dataset.a = q; $('#vista').append(b); b.click(); b.remove(); }
}
$('#fab').innerHTML = ic('mas');
$('#ir-ajustes').innerHTML = ic('ajustes');
$$('#nav a').forEach((a) => { a.insertAdjacentHTML('afterbegin', ic(a.dataset.v)); });
iniciar();
