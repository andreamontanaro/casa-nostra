'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { Download, Share } from 'lucide-react'
import { Button } from '@/components/ui/Button'

interface InstallEvent extends Event {
  prompt(): Promise<unknown>
}

type InstallOffer = { install: () => void } | 'ios' | 'android' | null
const Offer = createContext<InstallOffer>(null)

/** L'evento può arrivare prima di entrare nelle Impostazioni. Lo conserviamo
 * nel layout, solo in memoria e solo fino al primo utilizzo. */
export function AppInstall({ children }: { children: React.ReactNode }) {
  const [offer, setOffer] = useState<InstallOffer>(null)

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)')
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    const fallback = ios ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : null
    const installed = () => setOffer(null)
    const update = () => setOffer(standalone.matches || ('standalone' in navigator && navigator.standalone) ? null : fallback)
    const available = (event: Event) => {
      if (standalone.matches || !('prompt' in event) || typeof event.prompt !== 'function') return
      event.preventDefault()
      // Il prompt è monouso anche passando dal login alle impostazioni.
      setOffer({
        async install() {
          setOffer(fallback)
          try { await (event as InstallEvent).prompt() } catch { /* Rimane il menu del browser. */ }
        },
      })
    }
    update()
    window.addEventListener('beforeinstallprompt', available)
    window.addEventListener('appinstalled', installed)
    standalone.addEventListener('change', update)
    return () => {
      window.removeEventListener('beforeinstallprompt', available)
      window.removeEventListener('appinstalled', installed)
      standalone.removeEventListener('change', update)
    }
  }, [])

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    // In sviluppo non interferiamo con le navigazioni di Next.
    const scope = process.env.NODE_ENV === 'production' ? '/' : '/condividi'
    navigator.serviceWorker.register('/sw.js', { scope, updateViaCache: 'none' })
      .then(async () => {
        if (scope !== '/') return
        // Solo una volta attivo il nuovo worker si può ritirare il vecchio
        // scope più specifico. La cache temporanea dello scontrino resta.
        await navigator.serviceWorker.ready
        const legacy = await navigator.serviceWorker.getRegistration('/condividi')
        if (legacy?.scope === new URL('/condividi', location.origin).href &&
            legacy.active?.scriptURL === new URL('/sw.js', location.origin).href) {
          await legacy.unregister()
        }
      })
      .catch(() => { /* Navigazione normale anche senza service worker. */ })
  }, [])

  return <Offer value={offer}>{children}</Offer>
}

export function InstallControl() {
  const offer = useContext(Offer)
  if (!offer) return null
  if (typeof offer !== 'string') {
    return <Button type="button" variant="secondary" className="w-full" onClick={offer.install}><Download className="size-5" aria-hidden />Installa Casa Nostra</Button>
  }
  return <details className="text-sm">
    <summary className="flex min-h-12 list-none items-center justify-center gap-2 rounded-field bg-accent-muted px-4 text-row font-bold text-accent-soft [&::-webkit-details-marker]:hidden">
      {offer === 'ios' ? <Share className="size-5" aria-hidden /> : <Download className="size-5" aria-hidden />}
      Aggiungi alla schermata Home
    </summary>
    <p className="px-1 pt-2 text-muted">
      {offer === 'ios'
        ? 'In Safari tocca Condividi, poi “Aggiungi alla schermata Home”. Se disponibile, attiva “Apri come app web” e tocca “Aggiungi”.'
        : 'Apri il menu del browser e scegli “Installa app” o “Aggiungi alla schermata Home”, se disponibile.'}
    </p>
  </details>
}
