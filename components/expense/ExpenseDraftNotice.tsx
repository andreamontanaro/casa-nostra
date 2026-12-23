'use client'

import { useSyncExternalStore } from 'react'

export const DRAFT_EVENT = 'casa-nostra:expense-draft'
export function draftKey(userId: string) { return 'casa-nostra:expense-draft:' + userId }
export function saveDraft(userId: string, value: unknown) {
  try { sessionStorage.setItem(draftKey(userId), JSON.stringify(value)); window.dispatchEvent(new Event(DRAFT_EVENT)) } catch {}
}
export function clearDraft(userId: string) {
  try { sessionStorage.removeItem(draftKey(userId)); window.dispatchEvent(new Event(DRAFT_EVENT)) } catch {}
}
function subscribe(callback: () => void) {
  window.addEventListener(DRAFT_EVENT, callback)
  return () => window.removeEventListener(DRAFT_EVENT, callback)
}

/** Una riga sola, per non spingere giù l'importo: riprendi o scarta la spesa lasciata a metà. */
export function ExpenseDraftNotice({ userId, onRestore }: { userId: string; onRestore: (draft: unknown) => void }) {
  const raw = useSyncExternalStore(subscribe, () => {
    try { return sessionStorage.getItem(draftKey(userId)) } catch { return null }
  }, () => null)
  if (!raw) return null
  const button = 'min-h-11 shrink-0 rounded-xl px-2.5 text-sm font-extrabold active:bg-surface/50'
  return (
    <div className="mt-1 flex shrink-0 items-center gap-1 rounded-field bg-accent-muted pr-1.5 pl-3.5 text-accent-soft">
      <p className="min-w-0 flex-1 py-2 text-sm leading-tight font-semibold">Hai una spesa a metà</p>
      <button type="button" className={button} onClick={() => { try { onRestore(JSON.parse(raw)) } catch { clearDraft(userId) } }}>Riprendi</button>
      <button type="button" className={button} onClick={() => clearDraft(userId)}>Scarta</button>
    </div>
  )
}
