import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { loadTs } from './load-ts.mjs'

const { generateApiKey, hashApiKey, readBearerKey, KEY_NAME_MAX } = await loadTs('../lib/mcp/keys.ts')
const migration = await readFile(new URL('../docs/migrations/2026-12-29_mcp.sql', import.meta.url), 'utf8')

test('una chiave nuova si rilegge dall’header e combacia con la sua impronta', () => {
  const { key, hash, hint } = generateApiKey()
  assert.equal(readBearerKey(`Bearer ${key}`), key)
  assert.equal(readBearerKey(`bearer ${key}`), key)
  assert.equal(hashApiKey(key), hash)
  assert.match(hash, /^[0-9a-f]{64}$/)
  assert.ok(key.endsWith(hint) && hint.length === 4)
  assert.notEqual(generateApiKey().key, key)
})

test('un header che non è una chiave viene scartato prima del database', () => {
  const { key } = generateApiKey()
  for (const header of [null, '', 'Bearer', 'Bearer ', key, `Basic ${key}`, `Bearer ${key}x`, `Bearer ${key} altro`, 'Bearer cn_corta']) {
    assert.equal(readBearerKey(header), null, String(header))
  }
})

test('il limite del nome è quello del database', () => {
  assert.ok(migration.includes(`BETWEEN 1 AND ${KEY_NAME_MAX}`))
})
