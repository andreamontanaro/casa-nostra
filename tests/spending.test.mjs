import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs } from './load-ts.mjs'
const { balanceParts, categoryTotals, selectionContribution } = await loadTs('../lib/spending.ts')

test('la torta rappresenta 900 euro di spese, il saldo compensa 400 e meno 60', () => {
  const expenses = [
    { category: 'affitto', amount: 800, my_contribution: 400 },
    { category: 'bolletta', amount: 100, my_contribution: -60 },
  ]
  assert.equal(categoryTotals(expenses).reduce((s, c) => s + c.total, 0), 900)
  assert.equal(selectionContribution(expenses), 340)
  assert.equal(selectionContribution(expenses.slice(1)), -60)
})
test('le compensazioni non cancellano le categorie e la selezione vuota vale zero', () => {
  const expenses = [{ category: 'altro', amount: 10, my_contribution: 5 }, { category: 'altro', amount: 10, my_contribution: -5 }]
  assert.deepEqual(categoryTotals(expenses), [{ category: 'altro', total: 20, contribution: 0, count: 2 }])
  assert.equal(selectionContribution(expenses), 0)
  assert.equal(selectionContribution([]), 0)
  assert.deepEqual(categoryTotals([]), [])
})
test('gli aggregati mantengono i centesimi anche con molti importi decimali', () => {
  const expenses = Array.from({ length: 101 }, () => ({ category: 'spesa', amount: .1, my_contribution: -.03 }))
  assert.equal(categoryTotals(expenses)[0].total, 10.1)
  assert.equal(selectionContribution(expenses), -3.03)
})

test('le due parti del saldo tornano sempre con il saldo, al centesimo', () => {
  const expenses = [-41.04, 16.8, -12.4, 22, .1, .2, 0].map((my_contribution) => ({ category: 'altro', amount: 100, my_contribution }))
  const { owed, credit } = balanceParts(expenses)
  assert.deepEqual({ owed, credit }, { owed: 53.44, credit: 39.1 })
  assert.equal(Math.round((credit - owed) * 100), Math.round(selectionContribution(expenses) * 100))
  assert.deepEqual(balanceParts([]), { owed: 0, credit: 0 })
})
const { contributionsById, expenseContribution } = await loadTs('../lib/spending.ts')

test('l’effetto sul saldo è anticipato meno quota, per chi guarda', () => {
  // 100 € 60/40 pagati da A (quota 60): +40 per A, −40 per B.
  assert.equal(expenseContribution({ amount: 100, paid_by: 'A' }, 60, 'A'), 40)
  assert.equal(expenseContribution({ amount: 100, paid_by: 'A' }, 40, 'B'), -40)
  // I centesimi restano esatti anche con quote a tre decimali della vista.
  assert.equal(expenseContribution({ amount: 10.1, paid_by: 'A' }, 6.06, 'A'), 4.04)
})

test('solo le spese aperte con una quota hanno un effetto sul saldo', () => {
  const expenses = [
    { id: 'aperta', amount: 800, paid_by: 'A', settlement_id: null },
    { id: 'altrui', amount: 50, paid_by: 'B', settlement_id: null },
    { id: 'saldata', amount: 30, paid_by: 'A', settlement_id: 'c1' },
    { id: 'appena-arrivata', amount: 12, paid_by: 'A', settlement_id: null },
  ]
  const shares = [
    { expense_id: 'aperta', user_id: 'A', user_share: 400 },
    { expense_id: 'aperta', user_id: 'B', user_share: 400 },
    { expense_id: 'altrui', user_id: 'A', user_share: 30 },
    { expense_id: 'altrui', user_id: 'B', user_share: 20 },
    { expense_id: 'saldata', user_id: 'A', user_share: 15 },
  ]
  assert.deepEqual(contributionsById(expenses, shares, 'A'), { aperta: 400, altrui: -30 })
  assert.deepEqual(contributionsById(expenses, shares, 'B'), { aperta: -400, altrui: 30 })
})
