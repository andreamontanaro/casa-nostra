import { createHash, randomBytes } from 'node:crypto'

/**
 * Le chiavi API degli agenti AI. Funzioni pure, senza database: le usano la
 * Server Action che le crea, la rotta `/api/mcp` che le verifica e i test.
 *
 * Una chiave sono 32 byte casuali: non si indovina, quindi per conservarla
 * basta un'impronta SHA-256 (niente sale né scrypt, che servono alle password).
 */

const PREFIX = 'cn_'
const KEY_PATTERN = /^cn_[A-Za-z0-9_-]{43}$/

export const KEY_NAME_MAX = 40

export function hashApiKey(key: string): string {
  return createHash('sha256').update(key).digest('hex')
}

/** Una chiave nuova: quella in chiaro si mostra una volta sola, il resto si salva. */
export function generateApiKey(): { key: string; hash: string; hint: string } {
  const key = PREFIX + randomBytes(32).toString('base64url')
  return { key, hash: hashApiKey(key), hint: key.slice(-4) }
}

/** La chiave nell'header `Authorization: Bearer …`, o null se manca o non ha la forma giusta. */
export function readBearerKey(header: string | null): string | null {
  const key = /^Bearer +(\S+) *$/i.exec(header ?? '')?.[1]
  return key && KEY_PATTERN.test(key) ? key : null
}
