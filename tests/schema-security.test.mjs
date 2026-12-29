import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const schema = await readFile(new URL('../docs/casa_nostra_schema.sql', import.meta.url), 'utf8')

test('ogni vista rispetta la RLS di chi legge', () => {
  const views = [...schema.matchAll(/^CREATE (?:OR REPLACE )?VIEW (\S+)\s+([^\n]*)/gm)]
  assert.ok(views.length >= 5)
  for (const [, name, rest] of views) assert.match(rest, /security_invoker = on/, name)
})
