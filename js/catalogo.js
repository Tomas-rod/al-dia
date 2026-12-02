// Biblioteca de ejercicios y plantillas de rutinas.
export const GRUPOS = [
  ['pecho', 'Pecho'], ['espalda', 'Espalda'], ['hombros', 'Hombros'], ['biceps', 'Bíceps'], ['triceps', 'Tríceps'],
  ['cuadriceps', 'Cuádriceps'], ['femorales', 'Femorales'], ['gluteos', 'Glúteos'], ['gemelos', 'Gemelos'], ['core', 'Core'],
].map(([id, nombre]) => ({ id, nombre }));
export const INFERIOR = ['cuadriceps', 'femorales', 'gluteos', 'gemelos'];
export const EQUIPOS = { barra: 'Barra', mancuerna: 'Mancuerna', maquina: 'Máquina', polea: 'Polea', corporal: 'Peso corporal' };
export const CARDIO = { correr: 'Correr', bici: 'Bici', cinta: 'Cinta', caminata: 'Caminata', natacion: 'Natación', futbol: 'Fútbol' };
export const TIPOS = { calentamiento: 'Calentamiento', efectiva: 'Efectiva', drop: 'Drop set', fallo: 'Al fallo' };

const B = 'barra', M = 'mancuerna', Q = 'maquina', P = 'polea', C = 'corporal';
const L = {
  pecho: [['press-banca', 'Press de banca', B], ['press-inclinado', 'Press inclinado', B], ['press-banca-manc', 'Press plano con mancuernas', M], ['press-incl-manc', 'Press inclinado con mancuernas', M], ['press-pecho-maq', 'Press de pecho en máquina', Q], ['aperturas', 'Aperturas con mancuernas', M], ['peck-deck', 'Peck deck', Q], ['cruces-polea', 'Cruces en polea', P], ['flexiones', 'Flexiones de brazos', C], ['fondos-pecho', 'Fondos en paralelas (pecho)', C]],
  espalda: [['dominadas', 'Dominadas', C], ['jalon', 'Jalón al pecho', P], ['jalon-neutro', 'Jalón agarre neutro', P], ['remo-barra', 'Remo con barra', B], ['remo-manc', 'Remo con mancuerna', M], ['remo-polea', 'Remo sentado en polea', P], ['remo-maq', 'Remo en máquina', Q], ['remo-t', 'Remo en barra T', B], ['pullover-polea', 'Pullover en polea', P], ['peso-muerto', 'Peso muerto', B], ['hiperext', 'Hiperextensiones', C]],
  hombros: [['press-militar', 'Press militar', B], ['press-hombro-manc', 'Press de hombros con mancuernas', M], ['press-hombro-maq', 'Press de hombros en máquina', Q], ['lat-manc', 'Elevaciones laterales', M], ['lat-polea', 'Elevaciones laterales en polea', P], ['lat-maq', 'Elevaciones laterales en máquina', Q], ['pajaros', 'Pájaros', M], ['face-pull', 'Face pull', P], ['rear-delt', 'Deltoides posterior en máquina', Q], ['encogimientos', 'Encogimientos', M]],
  biceps: [['curl-barra', 'Curl con barra', B], ['curl-manc', 'Curl con mancuernas', M], ['curl-martillo', 'Curl martillo', M], ['curl-inclinado', 'Curl inclinado', M], ['curl-predicador', 'Curl predicador', Q], ['curl-polea', 'Curl en polea', P]],
  triceps: [['triceps-polea', 'Extensión en polea (soga)', P], ['triceps-barra', 'Extensión en polea (barra)', P], ['frances', 'Press francés', B], ['triceps-copa', 'Copa con mancuerna', M], ['triceps-sobre', 'Extensión sobre la cabeza en polea', P], ['fondos-triceps', 'Fondos (tríceps)', C], ['press-cerrado', 'Press de banca agarre cerrado', B]],
  cuadriceps: [['sentadilla', 'Sentadilla', B], ['sentadilla-frontal', 'Sentadilla frontal', B], ['hack', 'Hack squat', Q], ['prensa', 'Prensa', Q], ['extension', 'Extensión de cuádriceps', Q], ['estocadas', 'Estocadas', M], ['bulgara', 'Sentadilla búlgara', M], ['goblet', 'Sentadilla goblet', M]],
  femorales: [['rdl', 'Peso muerto rumano', B], ['rdl-manc', 'Peso muerto rumano con mancuernas', M], ['curl-femoral', 'Curl femoral acostado', Q], ['curl-femoral-sent', 'Curl femoral sentado', Q], ['nordico', 'Curl nórdico', C], ['buenos-dias', 'Buenos días', B]],
  gluteos: [['hip-thrust', 'Hip thrust', B], ['puente', 'Puente de glúteos', C], ['patada-polea', 'Patada en polea', P], ['abductores', 'Abductores en máquina', Q], ['step-up', 'Subidas al cajón', M]],
  gemelos: [['gemelo-pie', 'Gemelos de pie', Q], ['gemelo-sent', 'Gemelos sentado', Q], ['gemelo-prensa', 'Gemelos en prensa', Q], ['gemelo-corp', 'Gemelos a una pierna', C]],
  core: [['plancha', 'Plancha (segundos)', C], ['crunch', 'Crunch', C], ['crunch-polea', 'Crunch en polea', P], ['elev-piernas', 'Elevación de piernas', C], ['rueda', 'Rueda abdominal', C], ['pallof', 'Press Pallof', P], ['russian', 'Giro ruso', M]],
};
export const BASE = Object.entries(L).flatMap(([grupo, xs]) => xs.map(([id, nombre, equipo]) => ({ id, nombre, grupo, equipo })));
const IDX = new Map(BASE.map((e) => [e.id, e]));
export const ejercicio = (S, id) => IDX.get(id) || S.ejercicios.find((e) => e.id === id) || { id, nombre: 'Ejercicio eliminado', grupo: '', equipo: '' };
export const todos = (S) => [...BASE, ...S.ejercicios];

// Cada línea: ejercicio, series, rango de repeticiones y descanso en segundos.
const items = (...ls) => ls.map((l) => {
  const [ej, series, r, d] = l.split(' '), [min, max] = r.split('-').map(Number);
  return { ej, series: +series, min, max, descanso: +d, notas: '' };
});
export const PLANTILLAS = [
  { id: 'full', nombre: 'Full Body 3 días', detalle: 'Lunes, miércoles y viernes', meta: 3, rutinas: [
    { nombre: 'Full Body A', dias: [1], items: items('sentadilla 3 6-10 150', 'press-banca 3 6-10 150', 'remo-barra 3 8-12 120', 'lat-manc 3 12-15 60', 'curl-manc 2 10-12 60', 'plancha 3 30-60 60') },
    { nombre: 'Full Body B', dias: [3], items: items('rdl 3 8-10 150', 'press-militar 3 6-10 120', 'jalon 3 8-12 120', 'prensa 3 10-12 120', 'triceps-polea 3 10-12 60', 'gemelo-pie 3 10-15 60') },
    { nombre: 'Full Body C', dias: [5], items: items('hip-thrust 3 8-12 120', 'press-incl-manc 3 8-12 120', 'remo-polea 3 8-12 120', 'extension 3 10-15 90', 'curl-femoral 3 10-15 90', 'elev-piernas 3 10-15 60') }] },
  { id: 'tp', nombre: 'Torso / Pierna 4 días', detalle: 'Lunes, martes, jueves y viernes', meta: 4, rutinas: [
    { nombre: 'Torso A', dias: [1], items: items('press-banca 4 6-8 150', 'remo-barra 4 6-10 120', 'press-hombro-manc 3 8-12 90', 'jalon 3 8-12 90', 'curl-barra 3 8-12 60', 'triceps-polea 3 10-12 60') },
    { nombre: 'Pierna A', dias: [2], items: items('sentadilla 4 6-8 180', 'rdl 3 8-10 150', 'prensa 3 10-12 120', 'curl-femoral 3 10-12 90', 'gemelo-pie 4 10-15 60', 'crunch-polea 3 12-15 60') },
    { nombre: 'Torso B', dias: [4], items: items('press-incl-manc 4 8-10 120', 'dominadas 4 6-10 120', 'remo-polea 3 8-12 90', 'lat-manc 4 12-15 60', 'curl-martillo 3 10-12 60', 'frances 3 10-12 60') },
    { nombre: 'Pierna B', dias: [5], items: items('peso-muerto 3 5-6 180', 'hack 3 8-12 120', 'hip-thrust 3 8-12 120', 'curl-femoral-sent 3 10-15 90', 'gemelo-sent 4 12-15 60', 'elev-piernas 3 10-15 60') }] },
  { id: 'ppl', nombre: 'Push / Pull / Piernas 6 días', detalle: 'De lunes a sábado', meta: 6, rutinas: [
    { nombre: 'Push', dias: [1, 4], items: items('press-banca 3 6-10 150', 'press-incl-manc 3 8-12 120', 'press-hombro-manc 3 8-12 90', 'lat-manc 4 12-15 60', 'triceps-polea 3 10-12 60', 'triceps-copa 2 10-12 60') },
    { nombre: 'Pull', dias: [2, 5], items: items('remo-barra 3 6-10 150', 'jalon 3 8-12 120', 'remo-polea 3 8-12 90', 'face-pull 3 12-15 60', 'curl-barra 3 8-12 60', 'curl-martillo 2 10-12 60') },
    { nombre: 'Piernas', dias: [3, 6], items: items('sentadilla 3 6-10 180', 'rdl 3 8-10 150', 'prensa 3 10-12 120', 'curl-femoral 3 10-12 90', 'hip-thrust 3 8-12 120', 'gemelo-pie 4 10-15 60', 'elev-piernas 3 10-15 60') }] },
];
