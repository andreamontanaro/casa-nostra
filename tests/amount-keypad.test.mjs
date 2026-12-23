import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs } from './load-ts.mjs'
const { KEYPAD_KEYS, keyFromKeyboard, pressKey, readAmountText } = await loadTs('../lib/amount-keypad.ts')

const type = (keys, start = '') => [...keys].reduce(pressKey, start)

test('il tastierino ha dodici tasti, una volta ciascuno', () => {
  assert.equal(KEYPAD_KEYS.length, 12)
  assert.equal(new Set(KEYPAD_KEYS).size, 12)
})

test('l’importo resta sempre valido mentre si scrive', () => {
  assert.equal(type('54,90'), '54,90')
  assert.equal(type('54,901'), '54,90', 'due decimali al massimo')
  assert.equal(type('1,2,3'), '1,23', 'una virgola sola')
  assert.equal(type(',5'), '0,5')
  assert.equal(type('007'), '7', 'niente zeri davanti')
  assert.equal(type('1234567'), '123456', 'sei cifre intere')
  assert.equal(pressKey('54,9', 'back'), '54,')
  assert.equal(pressKey('', 'back'), '')
})

test('un importo incollato si legge, anche con migliaia, simbolo o punto decimale', () => {
  assert.equal(readAmountText('€ 1.234,56', ''), '1234,56')
  assert.equal(readAmountText('1.234', ''), '1234')
  assert.equal(readAmountText('12.50', ''), '12,50')
  assert.equal(readAmountText('0045', ''), '45')
  assert.equal(readAmountText('', '12'), '', 'svuotare si può')
  assert.equal(readAmountText('dodici', '12'), '12', 'se non è un importo resta quello di prima')
  assert.equal(readAmountText('12,345', '9'), '9')
})

test('una tastiera vera usa gli stessi tasti, con punto e virgola uguali', () => {
  assert.equal(keyFromKeyboard('7'), '7')
  assert.equal(keyFromKeyboard('.'), ',')
  assert.equal(keyFromKeyboard(','), ',')
  assert.equal(keyFromKeyboard('Backspace'), 'back')
  assert.equal(keyFromKeyboard('Enter'), null)
  assert.equal(keyFromKeyboard('a'), null)
})
