import { fRelativa } from './util.js';
export const vencimientoTxt = (v, h) => (v.fecha < h ? `${v.concepto} venció ${fRelativa(v.fecha, h)}` : `${v.concepto} vence ${fRelativa(v.fecha, h)}`);
export const CARITAS = ['', 'Muy mal', 'Mal', 'Normal', 'Bien', 'Muy bien'];
