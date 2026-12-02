// Piezas de interfaz: hojas inferiores, formularios, avisos en pantalla y acciones delegadas.
import { $, $$, esc, parseMonto, parseDec, hoy, uid } from './util.js';
import { commit } from './store.js';

// ── Acciones: cualquier elemento con data-a="nombre" ──
const ACC = {};
export const acciones = (o) => Object.assign(ACC, o);
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]');
  if (!el || el.matches('select,input:not([type=checkbox])')) return;
  ACC[el.dataset.a]?.(el.dataset, el, e);
});
document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-c]');
  if (el) ACC[el.dataset.c]?.(el.dataset, el, e);
});

// ── Íconos (trazo) ──
const I = {
  hoy: '<path d="M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
  plata: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10.5h18M16 15h2"/>',
  trabajo: '<rect x="3.5" y="8" width="17" height="12" rx="3"/><path d="M9 8V6a1.500 1.500 0 0 1 1.500-1.500h3A1.500 1.500 0 0 1 15 6v2M3.500 13h17"/>',
  entreno: '<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
  salud: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.2 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
  mas: '<path d="M12 5v14M5 12h14"/>', menos: '<path d="M5 12h14"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>', ok: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  izq: '<path d="m14.5 6-6 6 6 6"/>', der: '<path d="m9.5 6 6 6-6 6"/>', arriba: '<path d="m6 14.5 6-6 6 6"/>', abajo: '<path d="m6 9.5 6 6 6-6"/>',
  agua: '<path d="M12 3.5s6 6.4 6 10.6a6 6 0 0 1-12 0C6 9.9 12 3.5 12 3.5z"/>', peso: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 10a5 5 0 0 1 7 0M12 10.5l1.5-2"/>',
  ajustes: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  fuego: '<path d="M12 3c1 4 5 5.5 5 10.5a5 5 0 0 1-10 0c0-2 1-3 1.8-4 .4 1.6 1.2 2 1.7 2C11 9 10.500 6 12 3z"/>',
  play: '<path d="M8 5.5v13l10.500-6.500z"/>', lapiz: '<path d="M5 19l1-4L16 5l3 3L9 18z"/>', basura: '<path d="M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13"/>', cambio: '<path d="M5 9h13l-3-3M19 15H6l3 3"/>', foto: '<rect x="3" y="7" width="18" height="13" rx="3"/><circle cx="12" cy="13.500" r="3.500"/><path d="M9 7l1.200-2.500h3.600L15 7"/>',
};
export const ic = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true">${I[n] || ''}</svg>`;

// ── Aviso breve en pantalla ──
let tToast;
export function toast(txt, o = {}) {
  const t = $('#toast');
  t.className = `show ${o.clase || ''}`;
  t.innerHTML = `<span>${esc(txt)}</span>${o.accion ? `<button type="button">${esc(o.accion)}</button>` : ''}`;
  if (o.accion) t.querySelector('button').onclick = () => { t.className = ''; o.f(); };
  // Dentro de una hoja modal, el aviso tiene que vivir en la capa superior.
  const d = $('dialog[open]');
  (d || document.body).append(t);
  clearTimeout(tToast);
  tToast = setTimeout(() => { t.className = ''; document.body.append(t); }, o.ms || (o.accion ? 5000 : 2400));
}

// ── Hoja inferior ──
export function sheet(titulo, html, alAbrir) {
  const d = document.createElement('dialog');
  d.className = 'sheet';
  d.innerHTML = `<div class="sheet-in"><header><h2>${esc(titulo)}</h2><button type="button" class="ibtn" data-x aria-label="Cerrar">${ic('x')}</button></header>${html}</div>`;
  // Se limpia al instante, sin esperar el evento "close" (que el navegador puede demorar).
  let cerrada = false;
  const limpiar = () => {
    if (cerrada) return;
    cerrada = true;
    const t = $('#toast');
    if (d.contains(t)) document.body.append(t);
    d.remove();
    d.alCerrar?.();
  };
  const cerrar = () => { d.close(); limpiar(); };
  d.addEventListener('close', limpiar);
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-x]')) cerrar(); });
  document.body.append(d);
  d.showModal();
  alAbrir?.(d, cerrar);
  return cerrar;
}
export function confirmar(titulo, texto, accion = 'Borrar') {
  return new Promise((ok) => {
    let r = false;
    sheet(titulo, `<p class="sub">${esc(texto)}</p><div class="fila-btn"><button class="btn sec" data-x>Cancelar</button><button class="btn peligro" data-ok>${esc(accion)}</button></div>`, (d, cerrar) => {
      d.querySelector('[data-ok]').onclick = () => { r = true; cerrar(); };
      d.alCerrar = () => ok(r);
    });
  });
}

// ── Formularios ──
// campos: {k, l, t: monto|dec|int|texto|fecha|hora|chips|escala|switch|area|select, v, req, ops, ph, ay}
const campo = (c) => {
  const n = `name="${esc(c.k)}"`, v = c.v ?? '';
  const lab = c.l ? `<span class="lab">${esc(c.l)}</span>` : '';
  switch (c.t) {
    case 'monto': return `<label class="f">${lab}<span class="inp-monto"><b>$</b><input ${n} inputmode="numeric" autocomplete="off" data-monto value="${v ? Number(v).toLocaleString('es-AR') : ''}" placeholder="0"></span></label>`;
    case 'dec': return `<label class="f">${lab}<input ${n} inputmode="decimal" autocomplete="off" value="${esc(v === '' ? '' : String(v).replace('.', ','))}" placeholder="${esc(c.ph || '')}"></label>`;
    case 'int': return `<label class="f">${lab}<input ${n} inputmode="numeric" autocomplete="off" value="${esc(v)}" placeholder="${esc(c.ph || '')}"></label>`;
    case 'fecha': return `<label class="f">${lab}<input type="date" ${n} value="${esc(v || hoy())}"></label>`;
    case 'hora': return `<label class="f">${lab}<input type="time" ${n} value="${esc(v)}"></label>`;
    case 'area': return `<label class="f">${lab}<textarea ${n} rows="2" placeholder="${esc(c.ph || '')}">${esc(v)}</textarea></label>`;
    case 'select': return `<label class="f">${lab}<select ${n}>${c.ops.map(([k, t]) => `<option value="${esc(k)}"${String(k) === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
    case 'switch': return `<label class="f sw">${lab}<input type="checkbox" role="switch" ${n}${v ? ' checked' : ''}></label>`;
    case 'chips': case 'escala': {
      const ops = c.t === 'escala' ? [1, 2, 3, 4, 5].map((x) => [x, x]) : c.ops;
      return `<fieldset class="f"><legend class="lab">${esc(c.l)}</legend><div class="chips${c.t === 'escala' ? ' esc' : ''}">${ops.map(([k, t, cl]) => `<label class="chip ${cl || ''}"><input type="radio" ${n} value="${esc(k)}"${String(k) === String(v) ? ' checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>${c.ay ? `<small class="mut">${esc(c.ay)}</small>` : ''}</fieldset>`;
    }
    default: return `<label class="f">${lab}<input ${n} autocomplete="off" autocapitalize="sentences" value="${esc(v)}" placeholder="${esc(c.ph || '')}"${c.lista ? ` list="dl-${esc(c.k)}"` : ''}>${c.lista ? `<datalist id="dl-${esc(c.k)}">${c.lista.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}</label>`;
  }
};
const LEER = {
  monto: (v) => parseMonto(v), dec: (v) => parseDec(v), int: (v) => { const n = parseMonto(v); return String(v).trim() === '' ? null : n; },
  escala: (v) => (v ? Number(v) : null),
};
export function form({ titulo, campos, ok = 'Guardar', guardar, borrar, pre = '', validar }) {
  const filas = [];
  for (let i = 0; i < campos.length; i++) {
    if (campos[i].medio && campos[i + 1]?.medio) { filas.push(`<div class="dos">${campo(campos[i])}${campo(campos[i + 1])}</div>`); i++; } else filas.push(campo(campos[i]));
  }
  return sheet(titulo, `${pre}<form novalidate>${filas.join('')}<p class="err" role="alert" hidden></p><div class="fila-btn">${borrar ? `<button type="button" class="btn sec rojo" data-del>${ic('basura')} Borrar</button>` : ''}<button class="btn">${esc(ok)}</button></div></form>`, (d, cerrar) => {
    const f = d.querySelector('form'), err = d.querySelector('.err');
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const o = {};
      let falta;
      for (const c of campos) {
        const el = f.elements[c.k], crudo = c.t === 'switch' ? el.checked : el.value;
        o[c.k] = LEER[c.t] ? LEER[c.t](crudo) : typeof crudo === 'string' ? crudo.trim() : crudo;
        if (c.req && !o[c.k] && !falta) falta = c;
      }
      const m = falta ? `Falta completar: ${falta.l || falta.k}` : validar?.(o);
      if (m) { err.textContent = m; err.hidden = false; f.elements[falta?.k]?.focus?.(); return; }
      cerrar();
      guardar(o);
    });
    const del = d.querySelector('[data-del]');
    if (del) del.onclick = () => { cerrar(); borrar(); };
    const p = f.querySelector('input:not([type=radio]):not([type=checkbox]):not([type=date]):not([type=time]),textarea');
    p?.focus();
  });
}
// Miles en vivo
document.addEventListener('input', (e) => {
  if (!e.target.matches('[data-monto]')) return;
  const n = parseMonto(e.target.value);
  e.target.value = n ? n.toLocaleString('es-AR') : '';
});

// Alta/edición/baja genérica de una tabla del estado, con "Deshacer".
export const guardarFila = (tabla, id, o, msg = 'Guardado') => {
  commit((S) => {
    const x = id && S[tabla].find((y) => y.id === id);
    if (x) { Object.assign(x, o); delete x.demo; } else S[tabla].push({ id: uid(), ...o });
  });
  toast(msg);
};
export const borrarFila = (tabla, id) => {
  let x, i;
  commit((S) => { i = S[tabla].findIndex((y) => y.id === id); if (i >= 0) [x] = S[tabla].splice(i, 1); });
  if (x) toast('Borrado', { accion: 'Deshacer', f: () => commit((S) => S[tabla].splice(Math.min(i, S[tabla].length), 0, x)) });
};

// ── Piezas visuales ──
export const barra = (pct, cl = '') => `<div class="barra ${cl}"><i style="width:${Math.max(0, Math.min(100, pct || 0))}%"></i></div>`;
export const anillo = (pct, txt, lab, color, attrs = '') => {
  const r = 32, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, (pct || 0) / 100));
  return `<button class="anillo" type="button" ${attrs}><svg viewBox="0 0 76 76" aria-hidden="true"><circle cx="38" cy="38" r="${r}" class="pista"/><circle cx="38" cy="38" r="${r}" stroke="${color}" stroke-dasharray="${c * p} ${c}" transform="rotate(-90 38 38)" class="arco"${p ? '' : ' style="opacity:0"'}/></svg><b>${esc(txt)}</b><span>${esc(lab)}</span></button>`;
};
export const subtabs = (base, tabs, act) => `<nav class="subtabs" aria-label="Secciones">${tabs.map(([k, t]) => `<a href="#/${base}/${k}"${k === act ? ' aria-current="page"' : ''}>${esc(t)}</a>`).join('')}</nav>`;
export const vacio = (t, btn = '') => `<div class="vacio"><p>${esc(t)}</p>${btn}</div>`;
export const selMes = (txt, a) => `<div class="selmes"><button class="ibtn" data-a="${a}" data-d="-1" aria-label="Anterior">${ic('izq')}</button><strong>${esc(txt)}</strong><button class="ibtn" data-a="${a}" data-d="1" aria-label="Siguiente">${ic('der')}</button></div>`;
export const centrarSubtab = () => $$('.subtabs [aria-current]').forEach((x) => { const n = x.parentElement; n.scrollLeft = x.offsetLeft - n.clientWidth / 2 + x.clientWidth / 2; });
