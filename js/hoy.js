import { esc, money, num, hoy, fLarga, difDias } from './util.js';
import { st } from './store.js';
import { acciones, ic, sheet, anillo } from './ui.js';
import { plata } from './trabajo.js';
import { trabajoTotal, porDia, proximos, rutinaDe, racha, aguaDia, delDia, horasSueno } from './calc.js';
import { vencimientoTxt } from './texto.js';
import { formPeso, formSueno, formPasos, sumarAgua, formAnimo } from './salud.js';
import { formCardio, empezar } from './entreno.js';

// Recordatorio semanal de backup, sólo si ya hay datos propios.
const tocaBackup = (S, h) => (!S.cfg.ultimoBackup || difDias(S.cfg.ultimoBackup, h) >= 7) && ['gastos', 'sesiones', 'pesos', 'ingresos', 'fijos', 'trabajo', 'cobros', 'cardio', 'sueno', 'pasos', 'agua', 'rutinas'].some((t) => S[t].some((x) => !x.demo));
export function vistaHoy() {
  const S = st.S, h = hoy(), p = porDia(S, h), v = proximos(S, h)[0], r = rutinaDe(S, h), k = racha(S, h);
  const hecho = S.sesiones.find((s) => s.fecha === h), agua = aguaDia(S, h), pasos = delDia(S, 'pasos', h)?.pasos || 0, su = delDia(S, 'sueno', h), hs = su ? horasSueno(su) : 0;
  const demo = S.cfg.demo, T = trabajoTotal(S), hayTrabajo = S.cfg.trabajo.jornal || S.cfg.trabajo.finde, debe = [['ARS', T.ARS.falta], ['USD', T.USD.falta]].filter(([, n]) => Math.round(n) > 0).map(([m, n]) => plata(n, m)).join(' + ');
  return `<p class="fecha-hoy">${fLarga(h)}</p>
  ${demo ? `<div class="aviso"><span>Estás viendo datos de ejemplo.</span><button data-a="demo-borrar">Borrar datos de ejemplo</button></div>` : ''}
  ${tocaBackup(S, h) ? `<div class="aviso"><span>${S.cfg.ultimoBackup ? `Último backup hace ${difDias(S.cfg.ultimoBackup, h)} días.` : 'Todavía no hiciste un backup.'}</span><button data-a="aj-json">Exportar ahora</button></div>` : ''}
  <a class="card hero" href="#/plata/${p.vacio ? 'presupuesto' : 'gastos'}"><span class="lab">Plata libre del mes</span>${p.vacio ? '<b class="grande">Sin cargar</b><span class="sub">Tocá para cargar tu sueldo y tus gastos fijos.</span>' : `<b class="grande ${p.resta < 0 ? 'rojo' : ''}">${money(p.resta)}</b><span class="sub">${p.resta < 0 ? 'Te pasaste de lo libre.' : `<b>${money(p.porDia)}</b> por día, ${p.dias === 1 ? 'último día del mes' : `quedan ${p.dias} días`}`}</span>`}</a>
  ${v ? `<a class="card fila-card" href="#/plata/calendario"><span class="redondo">${ic('plata')}</span><span><b>${esc(vencimientoTxt(v, h))}</b><small>${money(v.monto)}${v.estimado ? ' · estimado' : ''}</small></span>${ic('der', 'mut')}</a>` : ''}
  ${hayTrabajo ? `<a class="card fila-card" href="#/trabajo"><span class="redondo">${ic('trabajo')}</span><span><b>${debe ? `Te deben ${debe}` : 'No te deben nada'}</b><small>${S.trabajo.some((x) => x.fecha === h) ? 'Hoy trabajaste' : 'Hoy sin marcar'}</small></span>${ic('der', 'mut')}</a>` : ''}
  <section class="card"><div class="entre"><div><span class="lab">Entrenamiento de hoy</span><h2 class="sin">${S.enCurso ? esc(S.enCurso.rutinaNombre) : r ? esc(r.nombre) : hecho ? esc(hecho.rutinaNombre) : S.rutinas.length ? 'Descanso' : 'Sin rutina todavía'}</h2><small class="mut">${S.enCurso ? 'En curso' : hecho ? 'Hecho' : r ? `${r.items.length} ejercicios` : S.rutinas.length ? 'Hoy no te toca nada' : 'Armá una o elegí una plantilla'}</small></div>
  ${S.enCurso ? `<a class="btn" href="#/entreno/curso">Continuar</a>` : hecho ? `<span class="redondo ok">${ic('ok')}</span>` : r ? `<button class="btn" data-a="empezar" data-id="${r.id}">${ic('play')} Empezar</button>` : `<a class="btn sec" href="#/entreno/rutinas">Rutinas</a>`}</div></section>
  <a class="card fila-card" href="#/entreno/racha"><span class="redondo">${ic('fuego')}</span><span><b>${k.actual ? `Racha de ${k.actual} ${k.actual === 1 ? 'semana' : 'semanas'}` : 'Sin racha todavía'}</b><small>Esta semana: ${k.semana} de ${k.meta} entrenamientos</small></span>${ic('der', 'mut')}</a>
  <section class="card"><div class="anillos">
    ${anillo((agua / S.cfg.metaAgua) * 100, `${num(agua / 1000, 2)} L`, `Agua · ${num(S.cfg.metaAgua / 1000, 2)} L`, 'var(--c0)', 'data-a="agua"')}
    ${anillo((pasos / S.cfg.metaPasos) * 100, num(pasos), `Pasos · ${num(S.cfg.metaPasos)}`, 'var(--c1)', 'data-a="pasos"')}
    ${anillo((hs / S.cfg.metaSueno) * 100, hs ? `${num(hs, 1)} h` : '–', `Sueño · ${num(S.cfg.metaSueno, 1)} h`, 'var(--c3)', 'data-a="sueno"')}
  </div></section>
  ${delDia(S, 'animo', h) ? '' : `<button class="btn sec ancho" data-a="animo">¿Cómo estás hoy?</button>`}`;
}

const hojaAgua = () => sheet('Agua', `<p class="sub">Hoy llevás ${num(aguaDia(st.S, hoy()))} de ${num(st.S.cfg.metaAgua)} ml.</p><div class="dos"><button class="btn grande-btn" data-ml="250">+250 ml</button><button class="btn grande-btn" data-ml="500">+500 ml</button></div>`, (d, cerrar) => {
  d.querySelectorAll('[data-ml]').forEach((b) => { b.onclick = () => { cerrar(); sumarAgua(+b.dataset.ml); }; });
});
const hojaEntreno = () => {
  const S = st.S, r = rutinaDe(S, hoy());
  if (S.enCurso) { location.hash = '#/entreno/curso'; return; }
  const rs = [...S.rutinas].sort((a, b) => (b === r) - (a === r));
  sheet('Entrenamiento', `<div class="opciones">${rs.map((x) => `<button data-a="empezar" data-id="${x.id}" data-x><i class="punto" style="background:var(--c${x.color})"></i>${esc(x.nombre)}${x === r ? ' <i class="tag primero">Hoy</i>' : ''}</button>`).join('')}<button data-a="empezar" data-x><i class="punto"></i>Entrenamiento libre</button><button data-a="cardio" data-x><i class="punto"></i>Cardio</button></div>`);
};
acciones({
  fab: () => sheet('Cargar', `<div class="cuatro"><button data-a="gasto" data-x>${ic('plata')}Gasto</button><button data-a="agua" data-x>${ic('agua')}Agua</button><button data-a="peso" data-x>${ic('peso')}Peso</button><button data-a="q-entreno" data-x>${ic('entreno')}Entrenamiento</button><button data-a="tr-hoy" data-x>${ic('trabajo')}Trabajé hoy</button><button data-a="cobro" data-x>${ic('mas')}Cobro</button></div>`),
  agua: hojaAgua, peso: (d) => formPeso(d.id), pasos: (d) => formPasos(d.f), sueno: (d) => formSueno(d.f), animo: (d) => formAnimo(d.f), 'q-entreno': hojaEntreno,
  empezar: (d) => empezar(d.id), cardio: (d) => formCardio(d.id),
});
