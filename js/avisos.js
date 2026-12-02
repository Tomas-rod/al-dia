// Notificaciones: se revisan con la app abierta y, donde el sistema lo permite, en segundo plano desde el service worker.
import { hoy, masDias, p2, money, DIA2, diaSem } from './util.js';
import { st, kvGet, kvSet, flush } from './store.js';

export const soporta = 'Notification' in window && 'serviceWorker' in navigator;
export const permiso = () => (soporta ? Notification.permission : 'no');
export async function pedirPermiso() {
  if (!soporta) return 'no';
  const r = await Notification.requestPermission();
  if (r === 'granted') {
    try {
      const reg = await navigator.serviceWorker.ready;
      await reg.periodicSync?.register('avisos', { minInterval: 3600e3 });
    } catch { /* el sistema no permite segundo plano: quedan los avisos con la app abierta y el calendario */ }
    revisar();
  }
  return r;
}
let ocupado = false;
export async function revisar() {
  if (ocupado || st.bloqueada || permiso() !== 'granted') return;
  ocupado = true;
  try {
    const h = hoy(), reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return;
    const log = (await kvGet('avisos')) || {};
    for (const a of globalThis.AlDia.pendientes(st.S, new Date())) {
      if (log[a.id]) continue;
      log[a.id] = h;
      await reg.showNotification(a.titulo, { body: a.texto, tag: a.id, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: a.hash, lang: 'es-AR' });
    }
    const lim = masDias(h, -10);
    for (const k of Object.keys(log)) if (log[k] < lim) delete log[k];
    await kvSet('avisos', log);
  } catch { /* se reintenta en la próxima revisión */ } finally { ocupado = false; }
}
export function iniciarAvisos() {
  setInterval(revisar, 60000);
  document.addEventListener('visibilitychange', async () => { if (!document.hidden) { await flush(); revisar(); } });
  revisar();
}

// ── Calendario del teléfono (.ics): avisos confiables aunque la app esté cerrada ──
const escI = (s) => String(s).replace(/[\\;,]/g, (c) => '\\' + c).replace(/\r?\n/g, '\\n');
const RR = ['', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
export function calendarioICS(S, h = hoy()) {
  const A = S.cfg.avisos, ev = [], sello = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const evento = (uid, f, hora, titulo, o = {}) => {
    const d = f.replace(/-/g, ''), ini = hora ? `DTSTART:${d}T${hora.replace(':', '')}00` : `DTSTART;VALUE=DATE:${d}`;
    ev.push(['BEGIN:VEVENT', `UID:${uid}@aldia`, `DTSTAMP:${sello}`, ini, ...(hora ? ['DURATION:PT15M'] : []), `SUMMARY:${escI(titulo)}`, ...(o.regla ? [`RRULE:${o.regla}`] : []), 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escI(titulo)}`, `TRIGGER:${o.alarma || 'PT0M'}`, 'END:VALARM', 'END:VEVENT'].join('\r\n'));
  };
  // Cada vencimiento se repite todos los meses; la alarma suena el día anterior a la hora elegida.
  if (A.venc.on) {
    const [hh, mm] = A.venc.hora.split(':').map(Number), antes = 1440 - (hh * 60 + mm), vistos = new Set();
    for (const v of globalThis.AlDia.proximos(S, h)) {
      const k = `${v.concepto}|${v.dia}`;
      if (vistos.has(k) || v.fecha < h) continue;
      vistos.add(k);
      const regla = v.dia > 28 ? `FREQ=MONTHLY;BYMONTHDAY=${Array.from({ length: v.dia - 27 }, (_, i) => 28 + i).join(',')};BYSETPOS=-1` : `FREQ=MONTHLY;BYMONTHDAY=${v.dia}`;
      evento(`venc-${v.tabla}-${v.dia}-${encodeURIComponent(v.concepto)}`, v.fecha, null, `Vence ${v.concepto} ${money(v.monto)}`, { regla, alarma: `-PT${antes}M` });
    }
  }
  const prox = (dias) => { for (let i = 0; i < 7; i++) { const f = masDias(h, i); if (dias.includes(diaSem(f))) return f; } return h; };
  if (A.entreno.on) for (const r of S.rutinas) if (r.dias.length) evento(`entreno-${r.id}`, prox(r.dias), A.entreno.hora, `Entrenar: ${r.nombre}`, { regla: `FREQ=WEEKLY;BYDAY=${r.dias.map((d) => RR[d]).join(',')}` });
  if (A.peso.on) evento('peso', prox([A.peso.dia]), A.peso.hora, 'Pesarse', { regla: `FREQ=WEEKLY;BYDAY=${RR[A.peso.dia]}` });
  if (A.agua.on) {
    const [a, b] = [A.agua.desde, A.agua.hasta].map(globalThis.AlDia.minutos);
    for (let m = a + A.agua.cada * 60; m <= b; m += A.agua.cada * 60) evento(`agua-${m}`, h, `${p2(Math.floor(m / 60))}:${p2(m % 60)}`, 'Tomar agua', { regla: 'FREQ=DAILY' });
  }
  if (!ev.length) return null;
  // Líneas de más de 75 octetos se pliegan, como pide el formato.
  const plegar = (l) => { const out = []; let x = ''; for (const c of l) { if (new TextEncoder().encode(x + c).length > 73) { out.push(x); x = ' '; } x += c; } return [...out, x].join('\r\n'); };
  const txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Al dia//ES', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR', ''].join('\r\n');
  return new Blob([txt.split('\r\n').map(plegar).join('\r\n')], { type: 'text/calendar;charset=utf-8' });
}
export const DIAS_OPS = [1, 2, 3, 4, 5, 6, 7].map((d) => [d, DIA2[d]]);
