// Pantallas de ingreso, alta de cuenta y apertura de backups protegidos.
import { $, esc } from './util.js';
import { sheet, confirmar, toast } from './ui.js';
import { entrar, crearCuenta, importarTodo, borrarTodo, cambiarPass, quitarCuenta } from './store.js';
import { esSellado, abrirSellado } from './cripto.js';
import { deJSON } from './backup.js';

export const MIN_PASS = 8;
const AVISO = 'Si la olvidás no se puede recuperar: anotala en un lugar seguro.';
const campo = (k, l, t, ac) => `<label class="f"><span class="lab">${l}</span><input name="${k}" type="${t}" autocomplete="${ac}" autocapitalize="none" autocorrect="off" spellcheck="false" required></label>`;
const FIN = (html) => `<div class="ingreso-in"><img src="icons/icon-192.png" alt="" width="76" height="76"><h1>Al día</h1>${html}</div>`;

// Muestra una pantalla completa y ejecuta `enviar(datos)`; si falla, muestra el motivo.
function pantalla(html, enviar) {
  const p = $('#ingreso');
  p.innerHTML = FIN(html);
  p.hidden = false;
  document.body.classList.add('bloqueada');
  const f = p.querySelector('form'), err = p.querySelector('.err');
  f?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = f.querySelector('.btn'), txt = b.textContent;
    err.hidden = true;
    b.disabled = true;
    b.textContent = 'Un momento…';
    try { await enviar(Object.fromEntries(new FormData(f))); } catch (x) { err.textContent = x.message || 'No se pudo completar'; err.hidden = false; b.disabled = false; b.textContent = txt; }
  });
  return p;
}
const cerrar = () => { const p = $('#ingreso'); p.hidden = true; p.replaceChildren(); document.body.classList.remove('bloqueada'); };
const validar = (d) => {
  if (!d.usuario?.trim()) throw new Error('Elegí un usuario.');
  if ((d.pass || '').length < MIN_PASS) throw new Error(`La contraseña tiene que tener al menos ${MIN_PASS} caracteres.`);
  if (d.pass !== d.pass2) throw new Error('Las contraseñas no coinciden.');
};
const archivo = (p, sel, listo) => p.querySelector(sel)?.addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const r = await leerBackup(await f.text());
    if (!r || !(await confirmar('Importar backup', 'Los datos y las fotos del archivo reemplazan todo lo que hay en este dispositivo.', 'Importar'))) return;
    await importarTodo(r.estado, r.fotos, r.otra);
    cerrar();
    listo('importada');
  } catch (x) { toast(x.message || 'No se pudo leer el archivo', { ms: 4000 }); }
});

// Entrar a una cuenta existente.
export function pedirIngreso(listo) {
  const p = pantalla(`<form>${campo('usuario', 'Usuario', 'text', 'username')}${campo('pass', 'Contraseña', 'password', 'current-password')}<p class="err" role="alert" hidden></p><button class="btn ancho">Entrar</button></form><button class="btn texto ancho" data-olvide>Olvidé la contraseña</button>`, async (d) => { await entrar(d.usuario, d.pass); cerrar(); listo('entró'); });
  p.querySelector('[data-olvide]').onclick = () => sheet('Olvidé la contraseña', `<p class="sub">No se puede recuperar: los datos están cifrados con ella. Podés importar un backup cuya contraseña recuerdes, o borrar todo y empezar de cero.</p><label class="btn sec ancho">Importar un backup<input type="file" accept=".json,application/json" hidden data-imp></label><button class="btn texto rojo ancho" data-cero>Borrar todo y empezar de cero</button>`, (d, cerrarHoja) => {
    archivo(d, '[data-imp]', (r) => { cerrarHoja(); listo(r); });
    d.querySelector('[data-cero]').onclick = async () => {
      if (!(await confirmar('Borrar todo', 'Se borran todos los datos y fotos de este dispositivo. No se puede deshacer.', 'Borrar todo'))) return;
      await borrarTodo();
      location.reload();
    };
  });
}

// Primera vez: crear cuenta, traer un backup o seguir sin contraseña.
export function primeraVez(listo) {
  const p = pantalla(`<p class="sub centro">Creá tu usuario. Tus datos se guardan cifrados en este dispositivo.</p><form>${campo('usuario', 'Usuario', 'text', 'username')}${campo('pass', 'Contraseña', 'password', 'new-password')}${campo('pass2', 'Repetir contraseña', 'password', 'new-password')}<small class="mut">${AVISO}</small><p class="err" role="alert" hidden></p><button class="btn ancho">Crear y entrar</button></form><label class="btn sec ancho">Ya tengo un backup<input type="file" accept=".json,application/json" hidden data-imp></label><button class="btn texto ancho" data-sin>Seguir sin contraseña</button>`, async (d) => { validar(d); await crearCuenta(d.usuario, d.pass); cerrar(); listo('creada'); });
  archivo(p, '[data-imp]', listo);
  p.querySelector('[data-sin]').onclick = () => { cerrar(); listo('sin'); };
}

// Lee un backup JSON; si está protegido pide usuario y contraseña. Devuelve null si se cancela.
export async function leerBackup(txt) {
  if (!esSellado(txt)) return deJSON(txt);
  const r = await new Promise((ok) => {
    let res = null;
    sheet('Backup protegido', `<p class="sub">Usá el usuario y la contraseña con los que lo exportaste.</p><form>${campo('usuario', 'Usuario', 'text', 'username')}${campo('pass', 'Contraseña', 'password', 'current-password')}<p class="err" role="alert" hidden></p><button class="btn ancho">Abrir</button></form>`, (d, fin) => {
      d.alCerrar = () => ok(res);
      const f = d.querySelector('form'), err = d.querySelector('.err');
      f.onsubmit = async (e) => {
        e.preventDefault();
        const b = f.querySelector('.btn');
        b.disabled = true;
        try { res = await abrirSellado(txt, f.elements.usuario.value, f.elements.pass.value); fin(); } catch (x) { err.textContent = x.message; err.hidden = false; b.disabled = false; }
      };
    });
  });
  return r && { ...(await deJSON(r.texto)), otra: { cuenta: r.cuenta, clave: r.clave } };
}

// ── Desde Ajustes ──
function hojaPass(titulo, campos, ok, enviar, alListo) {
  sheet(titulo, `<form>${campos}<p class="err" role="alert" hidden></p><button class="btn ancho">${ok}</button></form>`, (d, fin) => {
    const f = d.querySelector('form'), err = d.querySelector('.err');
    f.onsubmit = async (e) => {
      e.preventDefault();
      const b = f.querySelector('.btn');
      b.disabled = true;
      try { await enviar(Object.fromEntries(new FormData(f))); fin(); alListo(); } catch (x) { err.textContent = x.message; err.hidden = false; b.disabled = false; }
    };
  });
}
export const hojaCrear = (f) => hojaPass('Usuario y contraseña', `${campo('usuario', 'Usuario', 'text', 'username')}${campo('pass', 'Contraseña', 'password', 'new-password')}${campo('pass2', 'Repetir contraseña', 'password', 'new-password')}<small class="mut">${AVISO}</small>`, 'Crear', async (d) => { validar(d); await crearCuenta(d.usuario, d.pass); }, f);
export const hojaCambiar = (usr, f) => hojaPass('Cambiar contraseña', `<input type="text" autocomplete="username" value="${esc(usr)}" hidden>${campo('actual', 'Contraseña actual', 'password', 'current-password')}${campo('pass', 'Contraseña nueva', 'password', 'new-password')}${campo('pass2', 'Repetir contraseña', 'password', 'new-password')}<small class="mut">Los backups ya exportados se siguen abriendo con la contraseña anterior.</small>`, 'Cambiar', async (d) => { validar({ ...d, usuario: 'x' }); await cambiarPass(d.actual, d.pass); }, f);
export const hojaQuitar = (f) => hojaPass('Quitar contraseña', `<p class="sub">Los datos dejan de estar cifrados en este dispositivo.</p>${campo('actual', 'Contraseña', 'password', 'current-password')}`, 'Quitar', (d) => quitarCuenta(d.actual), f);
