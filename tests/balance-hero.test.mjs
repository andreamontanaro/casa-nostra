import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { loadTs } from './load-ts.mjs'
const { HERO_FULL, HERO_PLAIN, heroProgress, textWidth } = await loadTs('../lib/balance-hero.ts')

test('la fascia si chiude nello spazio che libera, e resta aperta nel rimbalzo di iOS', () => {
  assert.equal(heroProgress(0, HERO_FULL), 0)
  assert.equal(heroProgress(-80, HERO_FULL), 0)
  assert.equal(heroProgress(HERO_FULL.open - HERO_FULL.shut, HERO_FULL), 1)
  assert.equal(heroProgress(5000, HERO_FULL), 1)
  assert.equal(heroProgress((HERO_PLAIN.open - HERO_PLAIN.shut) / 2, HERO_PLAIN), 0.5)
})

test('le altezze in lib/balance-hero.ts sono quelle di globals.css', async () => {
  const css = await readFile(new URL('../app/globals.css', import.meta.url), 'utf8')
  const hero = css.slice(css.indexOf('  .balance-hero {'))
  assert.equal(Number(hero.match(/--open: (\d+)px/)[1]), HERO_FULL.open)
  assert.equal(Number(hero.match(/--shut: (\d+)px/)[1]), HERO_FULL.shut)
})

test('un importo più lungo occupa più spazio, quindi rimpicciolisce', () => {
  assert.ok(textWidth('41,04') < textWidth('1.241,04'))
  assert.ok(textWidth('1,1') < textWidth('111'), 'la virgola è più stretta di una cifra')
  assert.equal(textWidth(''), 0)
})
