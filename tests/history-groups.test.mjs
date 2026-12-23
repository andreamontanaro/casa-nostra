import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs } from './load-ts.mjs'
const { historyGroup, monthTitle } = await loadTs('../lib/history-groups.ts')

// Mercoledì 23 dicembre 2026: la settimana comincia lunedì 21.
const today = '2026-12-23'
const title = (day, now = today) => historyGroup(day, now).title

test('vicino a oggi per giorni e settimane, poi per mesi', () => {
  assert.equal(title('2026-12-28'), 'In arrivo')
  assert.equal(title('2026-12-23'), 'Oggi')
  assert.equal(title('2026-12-22'), 'Ieri')
  assert.equal(title('2026-12-21'), 'Questa settimana')
  assert.equal(title('2026-12-20'), 'Settimana scorsa')
  assert.equal(title('2026-12-14'), 'Settimana scorsa')
  assert.equal(title('2026-12-13'), 'Inizio dicembre')
  assert.equal(title('2026-11-30'), 'Novembre')
  assert.equal(title('2025-12-31'), 'Dicembre 2025')
})

test('di lunedì ieri è già nella settimana scorsa, ma resta «Ieri»', () => {
  assert.equal(title('2026-12-20', '2026-12-21'), 'Ieri')
  assert.equal(title('2026-12-19', '2026-12-21'), 'Settimana scorsa')
})

test('le chiavi seguono l’ordine dell’elenco e solo i giorni singoli non ripetono la data', () => {
  assert.equal(historyGroup('2026-11-02', today).key, historyGroup('2026-11-30', today).key)
  assert.notEqual(historyGroup('2025-11-02', today).key, historyGroup('2026-11-02', today).key)
  assert.deepEqual(['2026-12-23', '2026-12-22', '2026-12-21', '2026-11-02'].map((d) => historyGroup(d, today).single), [true, true, false, false])
})

test('il mese per esteso', () => {
  assert.equal(monthTitle('2026-12'), 'Dicembre 2026')
})
