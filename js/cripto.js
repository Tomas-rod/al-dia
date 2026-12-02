// Cuenta local: la contraseña protege una clave al azar, y esa clave cifra los datos (AES-GCM). Sin DOM.
const ENC = new TextEncoder(), DEC = new TextDecoder();
const VUELTAS = 600000, MAX_VUELTAS = 5000000;
const azar = (n) => crypto.getRandomValues(new Uint8Array(n));
export const aB64 = (buf) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
export const deB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const normUsuario = (u) => String(u ?? '').trim().normalize('NFKC').toLowerCase();

async function llave(usuario, pass, sal, vueltas) {
  const base = await crypto.subtle.importKey('raw', ENC.encode(`${normUsuario(usuario)}\n${String(pass).normalize('NFKC')}`), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: vueltas }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const importar = (cruda) => crypto.subtle.importKey('raw', cruda, 'AES-GCM', false, ['encrypt', 'decrypt']);
async function proteger(cruda, usuario, pass) {
  const sal = azar(16), iv = azar(12);
  const env = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await llave(usuario, pass, sal, VUELTAS), cruda);
  return { usuario: normUsuario(usuario), sal: aB64(sal), vueltas: VUELTAS, iv: aB64(iv), env: aB64(env) };
}
async function desproteger(c, usuario, pass) {
  try {
    if (!(c.vueltas > 0 && c.vueltas <= MAX_VUELTAS)) throw 0;
    return await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(c.iv) }, await llave(usuario, pass, deB64(c.sal), c.vueltas), deB64(c.env));
  } catch { throw new Error('Usuario o contraseña incorrectos'); }
}
export async function crearCuenta(usuario, pass) { const cruda = azar(32); return { cuenta: await proteger(cruda, usuario, pass), clave: await importar(cruda) }; }
export const abrirCuenta = async (c, usuario, pass) => importar(await desproteger(c, usuario, pass));
export const cambiarPass = async (c, actual, nueva) => proteger(await desproteger(c, c.usuario, actual), c.usuario, nueva);

export async function cifrarBytes(clave, buf) { const iv = azar(12); return { cif: 1, iv, datos: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, clave, buf) }; }
export const descifrarBytes = (clave, x) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: x.iv }, clave, x.datos);
export const cifrar = (clave, obj) => cifrarBytes(clave, ENC.encode(JSON.stringify(obj)));
export const descifrar = async (clave, x) => JSON.parse(DEC.decode(await descifrarBytes(clave, x)));

// ── Backup protegido: incluye la clave envuelta, así se abre con el usuario y la contraseña de ese momento ──
export async function sellar(cuenta, clave, texto) {
  const c = await cifrarBytes(clave, ENC.encode(texto));
  return JSON.stringify({ app: 'aldia', v: 2, cifrado: true, cuenta, iv: aB64(c.iv), datos: aB64(c.datos) });
}
export function esSellado(txt) { try { const x = JSON.parse(txt); return x?.app === 'aldia' && x.cifrado === true && !!x.cuenta && !!x.datos; } catch { return false; } }
export async function abrirSellado(txt, usuario, pass) {
  const x = JSON.parse(txt), clave = await abrirCuenta(x.cuenta, usuario, pass);
  let t;
  try { t = DEC.decode(await descifrarBytes(clave, { iv: deB64(x.iv), datos: deB64(x.datos) })); } catch { throw new Error('El backup está dañado'); }
  const { usuario: u, sal, vueltas, iv, env } = x.cuenta;
  return { texto: t, clave, cuenta: { usuario: normUsuario(u), sal, vueltas, iv, env } };
}
