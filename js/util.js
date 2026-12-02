// Utilidades puras: fechas locales, formato argentino y parseo de entradas.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const sum = (a, f = (x) => x) => a.reduce((t, x) => t + (Number(f(x)) || 0), 0);
export const avg = (a, f = (x) => x) => (a.length ? sum(a, f) / a.length : null);
export const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
export const agrupar = (a, f) => a.reduce((m, x) => { const k = f(x); (m[k] ||= []).push(x); return m; }, {});
export const porFecha = (a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0);

// ── Números ──
export const num = (n, d = 0) => (Number(n) || 0).toLocaleString('es-AR', { maximumFractionDigits: d });
export const money = (n) => { const r = Math.round(Number(n) || 0); return (r < 0 ? '-' : '') + '$' + Math.abs(r).toLocaleString('es-AR', { useGrouping: 'always' }); };
export const usd = (n) => { const r = Math.round(Number(n) || 0); return (r < 0 ? '-' : '') + 'US$' + Math.abs(r).toLocaleString('es-AR', { useGrouping: 'always' }); };
export const moneyCorto = (n) => {
  const a = Math.abs(n), s = n < 0 ? '-' : '';
  if (a >= 1e6) return `${s}$${num(a / 1e6, 1)}M`;
  if (a >= 1e3) return `${s}$${num(a / 1e3)}k`;
  return money(n);
};
export const parseMonto = (s) => Number(String(s ?? '').split(',')[0].replace(/\D/g, '')) || 0;
export const parseDec = (s) => {
  const t = String(s ?? '').trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
};
export const signo = (n, d = 1, u = '') => {
  if (n == null) return '–';
  const r = Math.round(n * 10 ** d) / 10 ** d || 0; // evita "-0"
  return `${r > 0 ? '+' : ''}${num(r, d)}${u}`;
};

// ── Fechas ('YYYY-MM-DD' local, mes 'YYYY-MM') ──
export const p2 = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const hoy = () => iso(new Date());
export const fecha = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1, 12); };
export const masDias = (s, n) => { const d = fecha(s); d.setDate(d.getDate() + n); return iso(d); };
export const difDias = (a, b) => Math.round((fecha(b) - fecha(a)) / 864e5);
export const mesDe = (s) => s.slice(0, 7);
export const masMes = (m, n) => { const d = fecha(m + '-01'); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7); };
export const diasMes = (m) => { const [y, mm] = m.split('-').map(Number); return new Date(y, mm, 0).getDate(); };
export const fechaEnMes = (m, dia) => `${m}-${p2(clamp(Math.round(dia) || 1, 1, diasMes(m)))}`;
export const diaSem = (s) => fecha(s).getDay() || 7; // 1 = lunes … 7 = domingo
export const lunes = (s) => masDias(s, 1 - diaSem(s));
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const MES3 = MESES.map((m) => m.slice(0, 3));
export const DIAS = ['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
export const DIA2 = ['', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const mesLargo = (m) => `${cap(MESES[+m.slice(5, 7) - 1])} ${m.slice(0, 4)}`;
export const mesCorto = (m) => cap(MES3[+m.slice(5, 7) - 1]);
export const fCorta = (s) => `${+s.slice(8)}/${+s.slice(5, 7)}`;
export const fLarga = (s) => `${cap(DIAS[diaSem(s)])} ${+s.slice(8)} de ${MESES[+s.slice(5, 7) - 1]}`;
export const fRelativa = (s, h = hoy()) => {
  const d = difDias(h, s);
  if (d === 0) return 'hoy';
  if (d === 1) return 'mañana';
  if (d === -1) return 'ayer';
  return d > 0 ? `en ${d} días` : `hace ${-d} días`;
};
export const durTxt = (min) => { const m = Math.round(min || 0); return m >= 60 ? `${Math.floor(m / 60)} h ${p2(m % 60)}` : `${m} min`; };
export const reloj = (seg) => { const s = Math.max(0, Math.floor(seg)), h = Math.floor(s / 3600); return (h ? h + ':' : '') + p2(Math.floor((s % 3600) / 60)) + ':' + p2(s % 60); };
