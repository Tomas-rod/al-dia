// Script clásico (lo usan la app y el service worker): vencimientos y avisos que corresponden en un momento dado.
(function (g) {
  const p2 = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const aFecha = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const dif = (a, b) => Math.round((aFecha(b) - aFecha(a)) / 864e5);
  const enMes = (m, dia) => {
    const [y, mm] = m.split('-').map(Number);
    return `${m}-${p2(Math.min(new Date(y, mm, 0).getDate(), Math.max(1, Math.round(dia) || 1)))}`;
  };
  const mesMas = (m) => { const [y, mm] = m.split('-').map(Number); return mm === 12 ? `${y + 1}-01` : `${y}-${p2(mm + 1)}`; };
  const orden = (a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0);

  // Vencimientos de un mes (fijos + suscripciones), ordenados.
  const vencMes = (S, mes) => ['fijos', 'subs'].flatMap((tabla) => S[tabla].filter((x) => x.mes === mes)
    .map((x) => ({ ...x, tabla, fecha: enMes(mes, x.dia) }))).sort(orden);

  // Impagos de este mes y del siguiente. Si el siguiente está vacío, se proyecta con los de este mes.
  const proximos = (S, hoy) => {
    const mes = hoy.slice(0, 7), sig = mesMas(mes), este = vencMes(S, mes), otro = vencMes(S, sig);
    const prox = otro.length ? otro : este.map((x) => ({ ...x, fecha: enMes(sig, x.dia), pagado: false, estimado: true }));
    return [...este, ...prox].filter((x) => !x.pagado).sort(orden);
  };

  const pesos = (n) => '$' + Math.round(n).toLocaleString('es-AR');
  const minutos = (h) => { const [a, b] = String(h || '0:0').split(':').map(Number); return (a || 0) * 60 + (b || 0); };

  // Devuelve [{id, titulo, texto, hash}]. `id` es único por día (o por tramo) para no repetir avisos.
  const pendientes = (S, ahora) => {
    const out = [], A = S.cfg.avisos, hoy = iso(ahora), min = ahora.getHours() * 60 + ahora.getMinutes(), ds = ahora.getDay() || 7;
    if (A.venc.on && min >= minutos(A.venc.hora)) {
      for (const v of proximos(S, hoy)) {
        if (dif(hoy, v.fecha) === 1) out.push({ id: `venc-${v.id}-${v.fecha}`, titulo: `Mañana vence: ${v.concepto}`, texto: pesos(v.monto), hash: '#/plata/calendario' });
      }
    }
    if (A.entreno.on && min >= minutos(A.entreno.hora) && !S.enCurso && !S.sesiones.some((s) => s.fecha === hoy)) {
      const r = S.rutinas.find((x) => x.dias.includes(ds));
      if (r) out.push({ id: `entreno-${hoy}`, titulo: `Hoy toca ${r.nombre}`, texto: 'Abrí la app y tocá Empezar.', hash: '#/hoy' });
    }
    if (A.agua.on && min >= minutos(A.agua.desde) && min <= minutos(A.agua.hasta)) {
      const ml = S.agua.filter((x) => x.fecha === hoy).reduce((t, x) => t + x.ml, 0);
      const tramo = Math.floor((min - minutos(A.agua.desde)) / (Math.max(1, A.agua.cada) * 60));
      if (ml < S.cfg.metaAgua && tramo > 0) out.push({ id: `agua-${hoy}-${tramo}`, titulo: 'Tomá agua', texto: `Llevás ${ml.toLocaleString('es-AR')} de ${S.cfg.metaAgua.toLocaleString('es-AR')} ml`, hash: '#/hoy' });
    }
    if (A.peso.on && min >= minutos(A.peso.hora) && ds === A.peso.dia && !S.pesos.some((x) => x.fecha === hoy)) {
      out.push({ id: `peso-${hoy}`, titulo: 'Día de pesarse', texto: 'Registralo en un toque.', hash: '#/salud/peso' });
    }
    return out;
  };
  g.AlDia = { vencMes, proximos, pendientes, minutos };
})(globalThis);
