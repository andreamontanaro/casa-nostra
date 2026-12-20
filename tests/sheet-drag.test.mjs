import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs } from './load-ts.mjs'

const { shouldDismissSheet } = await loadTs('../lib/sheet-drag.ts')

test('maniglia: tocco, piccolo spostamento o ritorno verso l’alto', () => {
  assert.equal(shouldDismissSheet(0, 400, 0, 0), false)
  assert.equal(shouldDismissSheet(18, 400, 18, 10), false)
  assert.equal(shouldDismissSheet(60, 800, -50, 20), false)
})

test('maniglia: swipe veloce oppure trascinamento deliberato anche lento', () => {
  assert.equal(shouldDismissSheet(52, 800, 42, 48), true)
  assert.equal(shouldDismissSheet(52, 800, 42, 240), false)
  assert.equal(shouldDismissSheet(90, 300, 10, 200), true)
  assert.equal(shouldDismissSheet(150, 850, 0, 250), true)
})
