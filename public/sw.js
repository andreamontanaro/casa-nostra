// Niente copie di pagine private, richieste RSC o API. La sola risorsa
// offline è inclusa nel worker: funziona anche senza Cache Storage.
// La cache separata dello scontrino è consumata da lib/share-target.ts.
const SHARE_CACHE = 'casa-nostra-condivisi'
const SHARED_RECEIPT_KEY = '/condiviso/scontrino'

self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (request.method === 'POST' && url.pathname === '/condividi') {
    event.respondWith(receiveShare(request))
    return
  }
  if (request.method !== 'GET' || request.mode !== 'navigate' ||
      url.pathname.startsWith('/api/') || url.pathname.startsWith('/_next/')) return

  // Non sostituire errori HTTP o redirect di autenticazione con l'offline.
  event.respondWith(fetch(request).catch(() => new Response(offlineDocument, {
    status: 503,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  })))
})

const offlineDocument = `<!doctype html>
<html lang="it">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="theme-color" content="#f8f5ef" media="(prefers-color-scheme:light)">
  <meta name="theme-color" content="#121b19" media="(prefers-color-scheme:dark)">
  <title>Casa Nostra · Connessione assente</title>
  <style>
    body{margin:0;min-height:100svh;display:grid;place-items:center;font:1rem/1.5 system-ui;color:#203b32;background:radial-gradient(ellipse at top right,#c6e5d9,transparent 70%),#f8f5ef}
    main{margin:max(1.5rem,env(safe-area-inset-top),env(safe-area-inset-left),env(safe-area-inset-bottom));max-width:22rem;text-align:center;padding:2rem 1.5rem;border-radius:2rem;background:#fff9;box-shadow:inset 0 1px 1px #fff9,0 8px 32px #1232}
    h1{font:600 1.9rem Georgia,serif;margin:1rem 0}
    button{min-height:48px;padding:0 2rem;border:0;border-radius:2rem;font:inherit;font-weight:600;background:#176b5b;color:white}
    @media(prefers-color-scheme:dark){body{color:#f4f0e8;background:#121b19}main{background:#1b2925}button{background:#94d5b8;color:#163c2d}}
  </style>
</head>
<body>
  <main>
    <strong>Casa Nostra</strong>
    <h1>Connessione assente</h1>
    <p>Riaprirò questa pagina appena torna la connessione. Per consultare i dati e salvare le modifiche serve la rete.</p>
    <button type="button">Riprova</button>
  </main>
  <script>
    function retry(){ location.reload() }
    document.querySelector('button').addEventListener('click',retry);
    window.addEventListener('online',retry,{once:true});
  </script>
</body>
</html>`

async function receiveShare(request) {
  const goTo = (esito) =>
    Response.redirect(new URL('/lista?condiviso=' + esito, self.location.origin).href, 303)
  try {
    const form = await request.formData()
    const file = form.getAll('scontrino').find((value) => value instanceof File && value.size > 0)
    if (!file) return goTo('vuoto')
    const cache = await caches.open(SHARE_CACHE)
    await cache.put(SHARED_RECEIPT_KEY, new Response(file, {
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
        'X-File-Name': encodeURIComponent(file.name || 'scontrino'),
      },
    }))
    return goTo('1')
  } catch {
    return goTo('errore')
  }
}
