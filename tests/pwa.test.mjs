import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'
import { loadTs } from './load-ts.mjs'

const read = (file) => readFile(new URL('../' + file, import.meta.url))
const worker = (await read('public/sw.js')).toString()
const manifest = JSON.parse(await read('public/manifest.webmanifest'))
const origin = 'https://casa.example'
const { SHARE_CACHE, SHARED_RECEIPT_KEY } = await loadTs('../lib/share-target.ts')
const { ACCENTS, DEFAULT_ACCENT, THEME_COLOR_DARK, THEME_COLOR_LIGHT } = await loadTs('../lib/theme.ts')

function setup(fetch) {
  let dispatch
  const files = new Map()
  runInNewContext(worker, {
    self: {
      location: { origin },
      addEventListener(name, handler) { if (name === 'fetch') dispatch = handler },
    },
    fetch, Response, URL, File,
    caches: {
      async open(name) {
        assert.equal(name, SHARE_CACHE)
        return { put: (key, value) => files.set(key, value) }
      },
    },
  })
  function visit(path, options = {}) {
    let result
    dispatch({
      request: { url: new URL(path, origin).href, mode: 'navigate', method: 'GET', ...options },
      respondWith(response) { result = response },
    })
    return result
  }
  return { visit, files }
}

test('manifest standalone, icone di installazione, scorciatoie e splash alle dimensioni dichiarate', async () => {
  assert.equal(manifest.display, 'standalone')
  assert.equal(manifest.id, '/')
  assert.equal(manifest.scope, '/')
  assert.equal(manifest.start_url, '/')
  assert.ok(manifest.icons.some(icon => icon.purpose === 'maskable'))
  const assets = [...manifest.icons, ...manifest.shortcuts.flatMap(s => s.icons),
    { src: '/apple-touch-icon.png', sizes: '180x180' }]
  const splash = JSON.parse(await read('lib/splash-screens.json'))
  assert.equal(splash.background, manifest.background_color)
  for (const { width, height, ratio } of splash.screens) {
    assets.push({ src: `/splash/${width}x${height}@${ratio}x.png`, sizes: `${width * ratio}x${height * ratio}` })
  }
  for (const { src, sizes } of assets) {
    const png = await read('public' + src)
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, sizes, src)
  }
})

test('offline solo per documenti, senza memorizzare le pagine né sostituire redirect e errori HTTP', async () => {
  const { visit, files } = setup(async () => { throw new Error('offline') })
  for (const path of ['/api/sync', '/_next/static/file.js', 'https://altro.example/']) {
    assert.equal(visit(path), undefined)
  }
  assert.equal(visit('/spese', { method: 'POST' }), undefined)
  assert.equal(visit('/spese?_rsc=1', { mode: 'cors' }), undefined)
  const response = await visit('/saldo')
  assert.equal(response.status, 503)
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  assert.match(await response.text(), /Riprova/)
  assert.equal(files.size, 0)
  for (const real of [Response.redirect(origin + '/login'), new Response('errore', { status: 500 }), new Response('saldo')]) {
    const online = setup(async () => real)
    assert.equal(await online.visit('/saldo'), real)
    assert.equal(online.files.size, 0)
  }
})

test('app installata e pagina senza connessione hanno gli stessi colori dell’app', () => {
  assert.equal(manifest.theme_color, THEME_COLOR_LIGHT)
  const { light, dark } = ACCENTS.find((a) => a.id === DEFAULT_ACCENT)
  for (const color of [THEME_COLOR_LIGHT, THEME_COLOR_DARK, light, dark]) assert.ok(worker.includes(color), color)
})

test('condivisione Android: lo scontrino rimane sul dispositivo e la lista lo trova con la stessa chiave', async () => {
  const { visit, files } = setup(() => assert.fail('upload inatteso'))
  const form = new FormData()
  const target = manifest.share_target
  const send = () => visit(target.action, { method: target.method, formData: async () => form })
  assert.equal((await send()).headers.get('location'), origin + '/lista?condiviso=vuoto')
  form.append(target.params.files[0].name, new File(['esempio'], 'caffè.pdf', { type: 'application/pdf' }))
  const response = await send()
  assert.equal(response.status, 303)
  assert.equal(response.headers.get('location'), origin + '/lista?condiviso=1')
  const saved = files.get(SHARED_RECEIPT_KEY)
  assert.equal(decodeURIComponent(saved.headers.get('X-File-Name')), 'caffè.pdf')
  assert.equal(await saved.text(), 'esempio')
})
