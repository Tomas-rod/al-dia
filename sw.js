// Offline y avisos en segundo plano. Al publicar cambios, subir VERSION.
const VERSION = 'aldia-7';
const JS = ['main', 'util', 'store', 'cripto', 'ingreso', 'esquema', 'catalogo', 'calc', 'avisos-calc', 'avisos', 'ui', 'charts', 'texto', 'hoy', 'plata', 'trabajo', 'dolar', 'entreno', 'curso', 'ejercicios', 'salud', 'ajustes', 'backup', 'xlsx', 'demo'];
const ARCHIVOS = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'icons/icon-192.png', 'icons/icon-512.png', ...JS.map((x) => `js/${x}.js`)];
const EJ = 'press-banca press-inclinado press-banca-manc press-incl-manc press-pecho-maq aperturas peck-deck cruces-polea flexiones fondos-pecho dominadas jalon jalon-neutro remo-barra remo-manc remo-polea remo-maq remo-t pullover-polea peso-muerto hiperext press-militar press-hombro-manc press-hombro-maq lat-manc lat-polea lat-maq pajaros face-pull rear-delt encogimientos curl-barra curl-manc curl-martillo curl-inclinado curl-predicador curl-polea triceps-polea triceps-barra frances triceps-copa triceps-sobre fondos-triceps press-cerrado sentadilla sentadilla-frontal hack prensa extension estocadas bulgara goblet rdl rdl-manc curl-femoral curl-femoral-sent nordico buenos-dias hip-thrust puente patada-polea abductores step-up gemelo-pie gemelo-sent gemelo-prensa gemelo-corp plancha crunch crunch-polea elev-piernas rueda pallof russian'.split(' ');
const IMGS = EJ.flatMap((x) => [`img/ej/${x}-1.svg`, `img/ej/${x}-2.svg`]);
importScripts('js/avisos-calc.js');

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS.map((u) => new Request(u, { cache: 'reload' }))))
    // Las ilustraciones no demoran la actualización: se copian de la versión anterior y lo que falte se baja después.
    .then(() => copiarImgs().catch(() => {})).then(() => self.skipWaiting()));
});
async function copiarImgs() {
  const c = await caches.open(VERSION), viejas = (await caches.keys()).filter((k) => k.startsWith('aldia-') && k !== VERSION);
  for (const k of viejas) {
    const v = await caches.open(k);
    await Promise.all(IMGS.map(async (u) => { const r = await v.match(u); if (r) await c.put(u, r); }));
  }
}
async function bajarImgs() {
  const c = await caches.open(VERSION);
  await Promise.allSettled(IMGS.map(async (u) => { if (!(await c.match(u))) await c.add(u); }));
}
self.addEventListener('message', (e) => { if (e.data === 'imgs') e.waitUntil(bajarImgs()); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('aldia-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const cache = () => caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || (e.request.mode === 'navigate' ? caches.match('index.html') : undefined));
  // En desarrollo, primero la red. Publicada, primero la copia local (abre al instante y sin conexión).
  if (u.hostname === 'localhost') e.respondWith(fetch(e.request).catch(async () => (await cache()) || Response.error()));
  else e.respondWith(cache().then((r) => r || fetch(e.request)));
});

const abrir = () => new Promise((ok, mal) => {
  const r = indexedDB.open('aldia', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('fotos', { keyPath: 'id' }); };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => mal(r.error);
});
const leer = (db, k) => new Promise((ok, mal) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => ok(q.result); q.onerror = () => mal(q.error); });
async function revisar() {
  const db = await abrir();
  try {
    let S = await leer(db, 'estado');
    if (S?.cif) {
      // Cifrado: sólo se puede revisar mientras la sesión siga abierta.
      const ses = await leer(db, 'sesion');
      if (!ses || ses.vence < Date.now()) return;
      S = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: S.iv }, ses.clave, S.datos)));
    }
    if (!S || Notification.permission !== 'granted') return;
    const log = (await leer(db, 'avisos')) || {}, d = new Date(), hoy = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    for (const a of AlDia.pendientes(S, d)) {
      if (log[a.id]) continue;
      log[a.id] = hoy;
      await self.registration.showNotification(a.titulo, { body: a.texto, tag: a.id, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: a.hash, lang: 'es-AR' });
    }
    await new Promise((ok, mal) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(log, 'avisos'); t.oncomplete = ok; t.onerror = () => mal(t.error); });
  } finally { db.close(); }
}
self.addEventListener('periodicsync', (e) => { if (e.tag === 'avisos') e.waitUntil(revisar()); });
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const hash = /^#\/[\w/-]*$/.test(e.notification.data || '') ? e.notification.data : '#/hoy', destino = new URL(`index.html${hash}`, self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (cs) => {
    if (!cs.length) return self.clients.openWindow(destino);
    const c = await cs[0].focus();
    return c.navigate(destino).catch(() => {});
  }));
});
