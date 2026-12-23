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
  <meta name="theme-color" content="#f1f4f2" media="(prefers-color-scheme:light)">
  <meta name="theme-color" content="#0e1512" media="(prefers-color-scheme:dark)">
  <title>Casa Nostra · Connessione assente</title>
  <style>
    :root{color-scheme:light dark}
    body{margin:0;min-height:100svh;display:grid;place-items:center;font:1rem/1.5 system-ui;color:#15211c;background:#f1f4f2}
    main{box-sizing:border-box;width:100%;max-width:26rem;padding:max(1.5rem,env(safe-area-inset-top)) max(1.5rem,env(safe-area-inset-right)) max(1.5rem,env(safe-area-inset-bottom)) max(1.5rem,env(safe-area-inset-left))}
    h1{font-size:2rem;line-height:1.1;letter-spacing:-.03em;margin:.25rem 0 .75rem}
    p{margin:0 0 1.5rem;color:#55635c}
    button{width:100%;min-height:54px;border:0;border-radius:1rem;font:inherit;font-weight:700;background:#087e5f;color:#fff}
    @media(prefers-color-scheme:dark){body{color:#edf3f0;background:#0e1512}p{color:#a3b2aa}button{background:#72dbb2;color:#0b2e23}}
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
