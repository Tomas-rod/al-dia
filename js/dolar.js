// Valor del dólar desde dolarapi.com (pública, sin clave). No se envía ningún dato de la app.
import { money } from './util.js';
import { st, commit } from './store.js';

export const CASAS = { blue: 'Blue', oficial: 'Oficial', bolsa: 'MEP' };
export const casaDe = (S) => (Object.hasOwn(CASAS, S.cfg.dolar.casa) ? S.cfg.dolar.casa : 'blue');
const CADA = 15 * 60000;
let ultimo = 0, fallo = false, pidiendo = null;

// Valor guardado, sólo si es de la cotización elegida.
export const valorDolar = (S) => { const d = S.cfg.dolar; return d.de === casaDe(S) ? Math.round(d.lado === 'venta' ? d.venta : d.compra) || 0 : 0; };
export const dolarFallo = () => fallo;
export function cuandoDolar(S) {
  const f = new Date(S.cfg.dolar.act);
  if (Number.isNaN(+f)) return '';
  return f.toLocaleString('es-AR', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
}
export const textoDolar = (S) => (valorDolar(S) ? `Compra ${money(S.cfg.dolar.compra)} · Venta ${money(S.cfg.dolar.venta)}` : fallo ? 'No se pudo consultar' : 'Consultando…');

export function actualizarDolar(forzar) {
  if (pidiendo) return pidiendo;
  if (!forzar && Date.now() - ultimo < CADA) return Promise.resolve(false);
  ultimo = Date.now();
  const casa = casaDe(st.S);
  pidiendo = (async () => {
    try {
      const r = await fetch(`https://dolarapi.com/v1/dolares/${casa}`, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error(r.status);
      const x = await r.json(), compra = Number(x.compra), venta = Number(x.venta), f = new Date(x.fechaActualizacion);
      if (!(compra > 0 && venta > 0) || Number.isNaN(+f)) throw new Error('respuesta inesperada');
      fallo = false;
      if (!st.bloqueada) commit((S) => Object.assign(S.cfg.dolar, { compra, venta, de: casa, act: `${f.toISOString().slice(0, 16)}Z` }));
    } catch { fallo = true; if (!st.bloqueada) commit(); }
    pidiendo = null;
    // Si mientras tanto se eligió otra cotización, se pide esa.
    if (!st.bloqueada && casaDe(st.S) !== casa) return actualizarDolar(true);
    return !fallo;
  })();
  return pidiendo;
}
