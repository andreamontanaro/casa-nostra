import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { loadTs } from './load-ts.mjs'
const { ACCENTS, DEFAULT_ACCENT, THEME_COLOR_DARK, THEME_COLOR_LIGHT, isAccent, personColors } = await loadTs('../lib/theme.ts')

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
const css = await read('app/globals.css')

/** Le dichiarazioni `--nome: valore;` del primo blocco che apre con `selector {`. */
function block(selector) {
  const start = css.indexOf(selector + ' {')
  if (start < 0) return null
  const body = css.slice(start + selector.length + 2, css.indexOf('}', start))
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]))
}
const root = block(':root')
const palette = (id) => block(`[data-accent="${id}"]`)

/** Le due varianti con gli stessi nomi: `v('accent')` è `--accent` o `--dk-accent`. */
const themes = (vars) => [['chiaro', '--'], ['scuro', '--dk-']].map(([label, prefix]) =>
  [label, (name) => vars[prefix + name] ?? root[prefix + name] ?? vars['--' + name] ?? root['--' + name]])

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
/** Come `color-mix(in srgb, a, b p%)`. */
const mix = (a, b, p) => {
  const [x, y] = [channels(a), channels(b)]
  return '#' + x.map((v, i) => Math.round(v + ((y[i] - v) * p) / 100).toString(16).padStart(2, '0')).join('')
}
function luminance(hex) {
  const [r, g, b] = channels(hex).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** L'inchiostro scritto sul tono medio, uguale nei due temi. */
const MID_INK = '#15211c'

test('la menta è il colore di base e gli id sono tutti diversi', () => {
  assert.equal(ACCENTS[0].id, DEFAULT_ACCENT)
  assert.equal(new Set(ACCENTS.map((a) => a.id)).size, ACCENTS.length)
  assert.equal(ACCENTS.length, 5)
  assert.ok(isAccent('oceano'))
  assert.ok(!isAccent('arcobaleno'))
  assert.ok(!isAccent(null))
})

test('ogni colore ha la palette completa, chiara e scura, valida su qualunque elemento', () => {
  const light = ['accent', 'accent-foreground', 'accent-mid', 'accent-muted', 'accent-soft', 'hero', 'hero-muted', 'hero-bar', 'hero-stripe']
  const dark = light.filter((name) => name !== 'hero-bar' && name !== 'hero-stripe')
  for (const { id } of ACCENTS) {
    const vars = palette(id)
    assert.ok(vars, `manca il blocco CSS di ${id}`)
    for (const name of light) assert.ok(vars['--' + name], `${id}: manca --${name}`)
    for (const name of dark) assert.ok(vars['--dk-' + name], `${id}: manca --dk-${name}`)
  }
  // Prima di ogni scelta :root ha i valori della menta: devono restare gli stessi.
  for (const [name, value] of Object.entries(palette(DEFAULT_ACCENT))) assert.equal(root[name], value, name)
})

test('i toni in lib/theme.ts e lo sfondo della barra di sistema sono quelli veri', () => {
  for (const { id, light, dark } of ACCENTS) {
    assert.equal(palette(id)['--accent'], light, `${id} chiaro`)
    assert.equal(palette(id)['--dk-accent'], dark, `${id} scuro`)
  }
  assert.equal(root['--background'], THEME_COLOR_LIGHT)
  assert.equal(root['--dk-background'], THEME_COLOR_DARK)
})

test('i testi reggono il contrasto AA con ogni colore, in chiaro e in scuro', () => {
  for (const { id } of ACCENTS) {
    for (const [theme, v] of themes(palette(id))) {
      const at = (what, a, b, min = 4.5) => assert.ok(contrast(a, b) >= min, `${id} ${theme}: ${what} (${contrast(a, b).toFixed(2)})`)
      at('pieno sullo sfondo', v('accent'), v('background'))
      at('pieno sulle superfici', v('accent'), v('surface'))
      at('testo sul pieno', v('accent-foreground'), v('accent'))
      at('testo sul contenitore', v('accent-soft'), v('accent-muted'))
      at('testo sul contenitore, su superficie alzata', v('accent-soft'), v('surface-raised'))
      at('bianco sulla fascia del saldo', '#ffffff', v('hero'), 7)
      at('testo secondario sulla fascia del saldo', v('hero-muted'), v('hero'))
      at('iniziale nel cerchio sulla fascia', v('hero'), v('hero-bar'))
      // Bottiglie e blocchi dell'altra persona.
      at('testo sul tono medio', MID_INK, v('accent-mid'))
      at('testo sulla tacca bonus', v('accent-soft'), mix(v('accent-muted'), v('accent-mid'), 30))
    }
  }
})

test('i neutri e l’attenzione reggono il contrasto AA', () => {
  for (const [theme, v] of themes({})) {
    const at = (what, a, b, min = 4.5) => assert.ok(contrast(a, b) >= min, `${theme}: ${what} (${contrast(a, b).toFixed(2)})`)
    for (const ground of ['background', 'surface', 'surface-raised']) {
      at(`testo su ${ground}`, v('foreground'), v(ground), 7)
      at(`testo secondario su ${ground}`, v('muted'), v(ground))
    }
    at('attenzione sullo sfondo', v('warning'), v('background'))
    at('attenzione sulle superfici', v('warning'), v('surface'))
    at('testo sul contenitore di attenzione', v('warning-soft'), v('warning-muted'))
    at('bordi dei controlli', v('border-strong'), v('surface'), 3)
  }
})

test('i colori ammessi dal database sono quelli dell’app', async () => {
  const ids = ACCENTS.map((a) => a.id).sort()
  for (const path of ['docs/migrations/2026-12-23_colore_persona.sql', 'docs/casa_nostra_schema.sql']) {
    const list = (await read(path)).match(/CHECK \(color IN \(([^)]+)\)\)/)
    assert.ok(list, `${path}: manca il vincolo su color`)
    assert.deepEqual(list[1].match(/\w+/g).sort(), ids, path)
  }
})

const andrea = { id: 'b-andrea', higher_income: true }
const fede = { id: 'a-fede', higher_income: false }

test('chi non ha scelto ha il colore del suo posto, uguale sui due telefoni', () => {
  const expected = { 'b-andrea': 'menta', 'a-fede': 'lavanda' }
  assert.deepEqual(personColors([andrea, fede]), expected)
  assert.deepEqual(personColors([fede, andrea]), expected)
  // Senza la colonna (migrazione non applicata) il campo non c'è proprio.
  assert.deepEqual(personColors([{ ...fede, color: null }, andrea]), expected)
})

test('la scelta vince, e due persone non hanno mai lo stesso colore', () => {
  assert.deepEqual(personColors([{ ...andrea, color: 'ambra' }, fede]), { 'b-andrea': 'ambra', 'a-fede': 'lavanda' })
  assert.notEqual(personColors([andrea, { ...fede, color: 'menta' }])['b-andrea'], 'menta')
  const same = personColors([{ ...andrea, color: 'oceano' }, { ...fede, color: 'oceano' }])
  assert.equal(same['b-andrea'], 'oceano')
  assert.notEqual(same['a-fede'], 'oceano')
  assert.equal(personColors([{ ...andrea, color: 'fucsia' }, fede])['b-andrea'], 'menta')
})
