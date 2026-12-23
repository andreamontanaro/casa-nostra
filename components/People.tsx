'use client'

import { Suspense, createContext, use, useEffect } from 'react'
import { ACCENT_STORAGE_KEY, syncThemeColor, type Accent } from '@/lib/theme'
import type { People } from '@/lib/queries'

/**
 * Le due persone di casa con i loro colori. Il layout le passa come promise
 * senza aspettarle: nessuna pagina attende una query in più. Chi le legge
 * (`usePeople`) sta dentro un `Suspense`.
 */
const PeopleContext = createContext<Promise<People | null> | null>(null)

export function PeopleProvider({ people, children }: { people: Promise<People | null>; children: React.ReactNode }) {
  return (
    <PeopleContext value={people}>
      <Suspense fallback={null}><AccentSync /></Suspense>
      {children}
    </PeopleContext>
  )
}

export function usePeople(): People | null {
  const promise = use(PeopleContext)
  return promise ? use(promise) : null
}

/** Veste l'app con un colore e lo ricorda per il prossimo avvio. */
export function applyAccent(color: Accent) {
  document.documentElement.dataset.accent = color
  try { localStorage.setItem(ACCENT_STORAGE_KEY, color) } catch {}
  syncThemeColor()
}

/**
 * Il colore vero è quello sul profilo. Prima del primo paint lo script di
 * `app/layout.tsx` usa la copia salvata sul dispositivo; qui la si allinea,
 * anche quando il colore è stato cambiato dall'altro telefono.
 */
function AccentSync() {
  const people = usePeople()
  const color = people?.colors[people.meId]
  useEffect(() => { if (color) applyAccent(color) }, [color])
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change', syncThemeColor)
    return () => media.removeEventListener('change', syncThemeColor)
  }, [])
  return null
}
