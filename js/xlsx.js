// Lectura y escritura mínima de .xlsx, sin dependencias.
const ENC = new TextEncoder(), DEC = new TextDecoder();
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = (u8) => { let c = 0xffffffff; for (const b of u8) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

export function zip(archivos) {
  const partes = [], central = [];
  let off = 0;
  for (const [nombre, txt] of Object.entries(archivos)) {
    const n = ENC.encode(nombre), d = ENC.encode(txt), crc = crc32(d);
    const cab = (sig, extra) => {
      const v = new DataView(new ArrayBuffer(sig === 0x04034b50 ? 30 : 46));
      let o = 0;
      const w16 = (x) => { v.setUint16(o, x, true); o += 2; }, w32 = (x) => { v.setUint32(o, x, true); o += 4; };
      w32(sig); if (extra) w16(20);
      w16(20); w16(0x0800); w16(0); w16(0); w16(0x21); w32(crc); w32(d.length); w32(d.length); w16(n.length); w16(0);
      if (extra) { w16(0); w16(0); w16(0); w32(0); w32(off); }
      return new Uint8Array(v.buffer);
    };
    central.push(cab(0x02014b50, true), n);
    const l = cab(0x04034b50, false);
    partes.push(l, n, d);
    off += l.length + n.length + d.length;
  }
  const tam = central.reduce((t, x) => t + x.length, 0), fin = new DataView(new ArrayBuffer(22)), k = Object.keys(archivos).length;
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, k, true); fin.setUint16(10, k, true); fin.setUint32(12, tam, true); fin.setUint32(16, off, true);
  return new Blob([...partes, ...central, new Uint8Array(fin.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

const MAX = 80e6; // tope de descompresión por archivo
async function inflar(u8) {
  const lector = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), trozos = [];
  let t = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    t += value.length;
    if (t > MAX) throw new Error('El archivo es demasiado grande');
    trozos.push(value);
  }
  return new Uint8Array(await new Blob(trozos).arrayBuffer());
}
export async function unzip(buf) {
  const v = new DataView(buf), u = new Uint8Array(buf), out = {};
  let e = u.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('El archivo no es un Excel válido');
  let p = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i > 0; i--) {
    const met = v.getUint16(p + 10, true), csz = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
    const nombre = DEC.decode(u.subarray(p + 46, p + 46 + nl));
    if (/\.(xml|rels)$/.test(nombre)) {
      const ini = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true), d = u.subarray(ini, ini + csz);
      out[nombre] = DEC.decode(met === 8 ? await inflar(d) : d);
    }
    p += 46 + nl + xl + cl;
  }
  return out;
}

const X = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const col = (i) => { let s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
const CAB = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

// hojas: {nombre: [[celda, …], …]} — la primera fila es el encabezado.
export function escribir(hojas) {
  const ns = Object.keys(hojas), M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006';
  const celda = (c, r, i) => {
    if (c == null || c === '') return '';
    const ref = `r="${col(i)}${r + 1}"${r ? '' : ' s="1"'}`;
    if (typeof c === 'number' && Number.isFinite(c)) return `<c ${ref}><v>${c}</v></c>`;
    if (typeof c === 'boolean') return `<c ${ref} t="b"><v>${+c}</v></c>`;
    return `<c ${ref} t="inlineStr"><is><t xml:space="preserve">${X(c)}</t></is></c>`;
  };
  const f = {
    '[Content_Types].xml': `${CAB}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${ns.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `${CAB}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${CAB}<workbook xmlns="${M}" xmlns:r="${R}"><sheets>${ns.map((n, i) => `<sheet name="${X(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${CAB}<Relationships xmlns="${P}/relationships">${ns.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${ns.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${CAB}<styleSheet xmlns="${M}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  };
  ns.forEach((n, k) => {
    const filas = hojas[n];
    f[`xl/worksheets/sheet${k + 1}.xml`] = `${CAB}<worksheet xmlns="${M}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${(filas[0] || ['']).map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="17" customWidth="1"/>`).join('')}</cols><sheetData>${filas.map((r, j) => `<row r="${j + 1}">${r.map((c, i) => celda(c, j, i)).join('')}</row>`).join('')}</sheetData></worksheet>`;
  });
  return zip(f);
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const des = (s) => s.replace(/&(#x?[\da-f]+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(parseInt(e[1] === 'x' ? e.slice(2) : e.slice(1), e[1] === 'x' ? 16 : 10)) : ENT[e] ?? m));
const textos = (x) => [...x.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g)].map((m) => des(m[1] || '')).join('');
const attr = (s, a) => s.match(new RegExp(`(?:^|\\s)${a}="([^"]*)"`))?.[1];

// Devuelve {hoja: [{encabezado: valor}, …]}
export async function leer(buf) {
  const z = await unzip(buf), out = {};
  if (!z['xl/workbook.xml']) throw new Error('El archivo no es un Excel válido');
  const comp = [...(z['xl/sharedStrings.xml'] || '').matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((m) => textos(m[1]));
  const rels = Object.fromEntries([...(z['xl/_rels/workbook.xml.rels'] || '').matchAll(/<Relationship\b([^>]*)>/g)].map((m) => [attr(m[1], 'Id'), attr(m[1], 'Target')]));
  for (const m of z['xl/workbook.xml'].matchAll(/<sheet\b([^>]*)>/g)) {
    const t = rels[attr(m[1], 'r:id')] || '', xml = z[t.startsWith('/') ? t.slice(1) : `xl/${t}`];
    if (!xml) continue;
    const filas = [...xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)].map((r) => {
      const f = [];
      let auto = 0;
      for (const c of r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = attr(c[1], 'r')?.match(/^[A-Z]+/)?.[0], tipo = attr(c[1], 't');
        const i = ref ? [...ref].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1 : auto;
        auto = i + 1;
        const v = (c[2] || '').match(/<v\b[^>]*>([\s\S]*?)<\/v>/)?.[1];
        if (tipo === 'inlineStr') f[i] = textos(c[2] || '');
        else if (v === undefined) f[i] = '';
        else f[i] = tipo === 's' ? comp[+v] ?? '' : tipo === 'b' ? v === '1' : tipo === 'str' ? des(v) : tipo === 'e' ? '' : Number(v);
      }
      return f;
    });
    const enc = (filas.shift() || []).map((x) => String(x ?? '').trim());
    out[des(attr(m[1], 'name') || '')] = filas.filter((f) => f.some((x) => x !== undefined && x !== '')).map((f) => Object.fromEntries(enc.map((k, i) => [k, f[i] ?? '']).filter(([k]) => k)));
  }
  return out;
}
