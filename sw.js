// Service worker: instala la app y la deja funcionar sin internet (incluidos los modelos del rostro).
// v2: identificación en el servidor (migración 237).
// v3: la app se abre SIEMPRE desde la caché (al instante, con o sin señal) y
//     se actualiza en segundo plano. Antes iba "red primero": con señal débil
//     la petición se quedaba colgada y la app no abría. Las versiones nuevas
//     llegan igual: al cambiar CACHE se descarga todo otra vez al instalar.
// v3.1: corrige la sincronización en tablets con Chrome viejo (falla de Apizaco).
// v3.2: versión visible, solo Entrada y Salida, el supervisor envía la ubicación.
const CACHE = 'asistencia-v3-2';
const ARCHIVOS = ['./', 'index.html', 'styles.css', 'app.js', 'config.js', 'manifest.webmanifest',
  'lib/face-api.esm.js',
  'modelos/tiny_face_detector_model-weights_manifest.json', 'modelos/tiny_face_detector_model.bin',
  'modelos/face_landmark_68_model-weights_manifest.json', 'modelos/face_landmark_68_model.bin',
  'modelos/face_recognition_model-weights_manifest.json', 'modelos/face_recognition_model.bin',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});
// Solo borra cachés viejas de ESTA app: el origen (autocom-shopcar.github.io) lo
// comparten otras apps, como Bandera 5.13.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('asistencia') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Caché primero (solo la de esta app). Lo que no son modelos ni librería se
// vuelve a pedir en segundo plano para tenerlo al día la próxima vez.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const fijo = url.pathname.includes('/modelos/') || url.pathname.includes('/lib/');
  e.respondWith(caches.open(CACHE).then(async c => {
    const guardado = await c.match(e.request, { ignoreSearch: true });
    const deRed = () => fetch(e.request).then(r => {
      if (r.ok) c.put(e.request, r.clone());
      return r;
    });
    if (guardado) {
      // Los modelos (~7 MB) no se vuelven a bajar; lo demás sí, sin esperar.
      if (!fijo) deRed().catch(() => {});
      return guardado;
    }
    // No está en la caché: de la red; sin red, la página principal.
    return deRed().catch(() => c.match('index.html'));
  }));
});
