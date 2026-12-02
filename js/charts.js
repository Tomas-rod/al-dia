// Gráficos SVG livianos: un solo eje, leyenda con 2+ series, detalle al tocar y tabla de datos.
import { esc, num } from './util.js';

const W = 340, ML = 40, MR = 10, MT = 12, MB = 20;
const paso = (max, n = 4) => { const c = max / n, p = 10 ** Math.floor(Math.log10(c)); return [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= c); };
const escala = (vals, cero) => {
  const v = vals.filter((x) => x != null && Number.isFinite(x));
  if (!v.length) return { a: 0, b: 1, t: [0, 1] };
  let a = cero ? Math.min(0, ...v) : Math.min(...v), b = Math.max(...v);
  if (a === b) { b += Math.abs(b) * 0.1 || 1; if (!cero) a -= Math.abs(a) * 0.1 || 1; }
  const s = paso(b - a), t = [];
  a = Math.floor(a / s) * s; b = Math.ceil(b / s) * s;
  for (let x = a; x <= b + s / 2; x += s) t.push(+x.toFixed(6));
  return { a, b, t };
};
const leyenda = (series, tipo) => (series.length < 2 ? '' : `<div class="ley">${series.map((s) => `<span><i class="${tipo}" style="background:${s.color}"></i>${esc(s.nombre)}</span>`).join('')}</div>`);
const tabla = (labels, series, fmt) => `<details class="datos"><summary>Ver datos</summary><div class="scroll"><table><thead><tr><th></th>${series.map((s) => `<th>${esc(s.nombre)}</th>`).join('')}</tr></thead><tbody>${labels.map((l, i) => (series.some((s) => s.vals[i] != null) ? `<tr><th>${esc(l)}</th>${series.map((s) => `<td>${s.vals[i] == null ? '–' : esc(fmt(s.vals[i]))}</td>`).join('')}</tr>` : '')).join('')}</tbody></table></div></details>`;
const ejes = (e, h, y, fy) => e.t.map((t) => `<line x1="${ML}" x2="${W - MR}" y1="${y(t)}" y2="${y(t)}" class="${t === 0 ? 'base' : 'grid'}"/><text x="${ML - 5}" y="${y(t) + 3.5}" text-anchor="end">${esc(fy(t))}</text>`).join('');
const etiquetasX = (labels, x, h) => {
  const salto = Math.ceil(labels.length / 7);
  return labels.map((l, i) => ((labels.length - 1 - i) % salto ? '' : `<text x="${x(i)}" y="${h - 5}" text-anchor="middle">${esc(l)}</text>`)).join('');
};
const tip = (l, series, i, fmt) => esc(JSON.stringify([l, ...series.filter((s) => s.vals[i] != null).map((s) => [s.nombre, fmt(s.vals[i]), s.color])]));
const fig = (titulo, svg, h, series, labels, fmt, tipo) => `<figure class="graf"><figcaption>${esc(titulo)}</figcaption>${leyenda(series, tipo)}<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(titulo)}">${svg}</svg>${tabla(labels, series, fmt)}</figure>`;
const hay = (series) => series.some((s) => s.vals.some((v) => v != null));
const nada = (titulo, t) => `<figure class="graf"><figcaption>${esc(titulo)}</figcaption><p class="mut">${esc(t || 'Todavía no hay datos para mostrar.')}</p></figure>`;

export function barras({ titulo, labels, series, fmt = num, fy = fmt, meta, h = 170 }) {
  if (!hay(series)) return nada(titulo);
  const e = escala([...series.flatMap((s) => s.vals), meta], true), ih = h - MT - MB, iw = W - ML - MR, bw = iw / labels.length;
  const y = (v) => MT + ih - ((v - e.a) / (e.b - e.a)) * ih, x = (i) => ML + bw * (i + 0.5);
  const w = Math.min(24, Math.max(2, (bw * 0.72 - 2 * (series.length - 1)) / series.length)), tot = w * series.length + 2 * (series.length - 1);
  let s = ejes(e, h, y, fy);
  labels.forEach((l, i) => {
    s += `<g class="hit" tabindex="0" data-tip="${tip(l, series, i, fmt)}"><rect x="${ML + bw * i}" y="${MT}" width="${bw}" height="${ih}" class="zona"/>${series.map((se, k) => {
      const v = se.vals[i];
      if (!v) return '';
      const x0 = x(i) - tot / 2 + k * (w + 2), y0 = y(v), al = y(0) - y0, r = Math.min(4, w / 2, Math.abs(al));
      return al < 0 ? `<rect x="${x0}" y="${y(0)}" width="${w}" height="${-al}" fill="${se.color}"/>` : `<path d="M${x0} ${y(0)}V${y0 + r}q0-${r} ${r}-${r}h${w - 2 * r}q${r} 0 ${r} ${r}V${y(0)}z" fill="${se.color}"/>`;
    }).join('')}</g>`;
  });
  if (meta) s += `<line x1="${ML}" x2="${W - MR}" y1="${y(meta)}" y2="${y(meta)}" class="meta"/><text x="${W - MR}" y="${y(meta) - 4}" text-anchor="end" class="fuerte">Meta ${esc(fmt(meta))}</text>`;
  return fig(titulo, s + etiquetasX(labels, x, h), h, series, labels, fmt, 'cuad');
}

// series[].puntos = sólo puntos, sin línea.
export function lineas({ titulo, labels, series, fmt = (v) => num(v, 1), fy = fmt, meta, cero = false, h = 170, sinDatos }) {
  if (!hay(series)) return nada(titulo, sinDatos);
  const e = escala([...series.flatMap((s) => s.vals), meta], cero), ih = h - MT - MB, iw = W - ML - MR - 12, n = labels.length;
  const x = (i) => ML + 8 + (n > 1 ? (iw * i) / (n - 1) : iw / 2), y = (v) => MT + ih - ((v - e.a) / (e.b - e.a)) * ih, bw = n > 1 ? iw / (n - 1) : iw;
  let s = ejes(e, h, y, fy);
  if (meta) s += `<line x1="${ML}" x2="${W - MR}" y1="${y(meta)}" y2="${y(meta)}" class="meta"/><text x="${W - MR}" y="${y(meta) - 4}" text-anchor="end" class="fuerte">Objetivo ${esc(fmt(meta))}</text>`;
  for (const se of series) {
    const ps = se.vals.map((v, i) => (v == null ? null : [x(i), y(v)])).filter(Boolean);
    if (!se.puntos && ps.length > 1) s += `<path d="M${ps.map((p) => p.map((c) => c.toFixed(1)).join(' ')).join('L')}" fill="none" stroke="${se.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    const dib = se.puntos || ps.length <= 16 ? ps : ps.slice(-1);
    s += dib.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="${se.puntos ? 3 : 4}" fill="${se.color}" class="pt"${se.puntos ? ' opacity=".55"' : ''}/>`).join('');
  }
  labels.forEach((l, i) => { if (series.some((se) => se.vals[i] != null)) s += `<g class="hit" tabindex="0" data-tip="${tip(l, series, i, fmt)}"><rect x="${x(i) - bw / 2}" y="${MT}" width="${bw}" height="${ih}" class="zona"/><line x1="${x(i)}" x2="${x(i)}" y1="${MT}" y2="${MT + ih}" class="cruz"/></g>`; });
  return fig(titulo, s + etiquetasX(labels, x, h), h, series, labels, fmt, 'linea');
}

export function dispersion({ titulo, pts, lx, ly, fx = (v) => num(v, 1), fy = (v) => num(v), color, h = 200 }) {
  if (pts.length < 3) return nada(titulo, 'Hacen falta al menos 3 días con ambos datos.');
  const ex = escala(pts.map((p) => p.x)), ey = escala(pts.map((p) => p.y)), ih = h - MT - MB - 12, iw = W - ML - MR;
  const x = (v) => ML + 6 + ((v - ex.a) / (ex.b - ex.a)) * (iw - 12), y = (v) => MT + ih - ((v - ey.a) / (ey.b - ey.a)) * ih;
  let s = ejes(ey, h, y, fy) + ex.t.map((t) => `<text x="${x(t)}" y="${MT + ih + 14}" text-anchor="middle">${esc(fx(t))}</text>`).join('');
  s += `<text x="${ML + iw / 2}" y="${h - 3}" text-anchor="middle" class="fuerte">${esc(lx)}</text>`;
  s += pts.map((p) => `<g class="hit" tabindex="0" data-tip="${esc(JSON.stringify([p.l, [lx, fx(p.x), color], [ly, fy(p.y), color]]))}"><circle cx="${x(p.x)}" cy="${y(p.y)}" r="12" class="zona"/><circle cx="${x(p.x)}" cy="${y(p.y)}" r="4.5" fill="${color}" class="pt"/></g>`).join('');
  return fig(titulo, s, h, [{ nombre: ly, vals: [] }], [], fy, '').replace(/<details[\s\S]*<\/details>/, `<details class="datos"><summary>Ver datos</summary><div class="scroll"><table><thead><tr><th></th><th>${esc(lx)}</th><th>${esc(ly)}</th></tr></thead><tbody>${pts.map((p) => `<tr><th>${esc(p.l)}</th><td>${esc(fx(p.x))}</td><td>${esc(fy(p.y))}</td></tr>`).join('')}</tbody></table></div></details>`);
}

// ── Detalle al tocar, pasar el mouse o enfocar ──
let caja;
function mostrar(g) {
  caja ||= document.body.appendChild(Object.assign(document.createElement('div'), { id: 'tip' }));
  const [l, ...fs] = JSON.parse(g.dataset.tip);
  caja.replaceChildren();
  const cab = document.createElement('small');
  cab.textContent = l;
  caja.append(cab);
  for (const [n, v, c] of fs) {
    const d = document.createElement('div'), i = document.createElement('i'), b = document.createElement('b'), t = document.createElement('span');
    i.style.background = c; b.textContent = v; t.textContent = n;
    d.append(i, b, t);
    caja.append(d);
  }
  caja.className = 'show';
  const r = g.getBoundingClientRect(), w = caja.offsetWidth, h = caja.offsetHeight;
  caja.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
  caja.style.top = `${r.top - h - 6 < 8 ? r.bottom + 6 : r.top - h - 6}px`;
}
const ocultar = () => { if (caja) caja.className = ''; };
const ver = (e) => { const g = e.target.closest?.('[data-tip]'); if (g) mostrar(g); else ocultar(); };
for (const ev of ['pointerover', 'pointerdown', 'focusin']) document.addEventListener(ev, ver);
addEventListener('scroll', ocultar, { passive: true, capture: true });
addEventListener('hashchange', ocultar);
