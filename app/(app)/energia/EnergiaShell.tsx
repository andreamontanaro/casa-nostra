'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronRight, CloudOff, Info, ShieldAlert, TriangleAlert, Unplug, ZapOff } from 'lucide-react'
import { ApplianceList, byConsumption } from '@/components/energy/ApplianceList'
import { DailyBars } from '@/components/energy/DailyBars'
import { PowerHistoryChart } from '@/components/energy/PowerHistoryChart'
import { PowerMeter } from '@/components/energy/PowerMeter'
import { PageHeader } from '@/components/HeaderActions'
import { Card, Panel } from '@/components/ui/Card'
import { ListRow } from '@/components/ui/ListRow'
import { Sheet } from '@/components/ui/Sheet'
import { Skeleton } from '@/components/ui/Skeleton'
import { formatDateShort, formatDateTime, formatTime } from '@/lib/fmt'
import type { EnergyDetails, EnergySnapshot, EnergyStatus, LoadNotice } from '@/lib/energy/readings'
/** Ogni quanto si chiede la potenza, a pagina aperta e visibile. */
const POLL_MS = 15_000
/** Tetto dell'attesa tra un tentativo e l'altro quando Fastweb non risponde. */
const MAX_WAIT_MS = 5 * 60_000
/** Focus e ritorno in rete non fanno partire richieste più fitte di così. */
const MIN_GAP_MS = 5_000
/** Una lettura più vecchia di così si mostra attenuata, con l'ora. */
const STALE_MS = 2 * 60_000

const STATUSES: EnergyStatus[] = ['ok', 'spento', 'captcha', 'rifiutato', 'errore']

function isSnapshot(value: unknown): value is EnergySnapshot {
  return typeof value === 'object' && value !== null && STATUSES.includes((value as EnergySnapshot).status)
}

/** «adesso», «12 secondi fa», «3 minuti fa», poi l'ora. */
function agoLabel(iso: string, now: number): string {
  const seconds = Math.max(0, Math.round((now - Date.parse(iso)) / 1000))
  if (seconds < 10) return 'adesso'
  if (seconds < 60) return `${seconds} secondi fa`
  if (seconds < 120) return 'un minuto fa'
  if (seconds < 3600) return `${Math.floor(seconds / 60)} minuti fa`
  return `alle ${formatTime(iso)}`
}
/**
 * Tiene aggiornata la lettura: ogni 15 s chiede `/api/energia`, solo a pagina
 * visibile e in rete, una richiesta alla volta. Al ritorno nella pagina chiede
 * subito. Se Fastweb non risponde l'attesa raddoppia (fino a 5 minuti), e dopo
 * un captcha o un rifiuto si aspetta l'ora che dice il server.
 *
 * La serie delle ultime 6 ore pesa (~15 KB): si dice al server quale si ha già
 * (`?storia=`) e lui la rimanda solo quando è cambiata, una volta al minuto.
 */
function useEnergyPolling(initial: EnergySnapshot) {
  const [snapshot, setSnapshot] = useState(initial)
  const [loading, setLoading] = useState(false)
  // Almeno una risposta arrivata: da lì un dato che manca è "non c'è", non "sta arrivando".
  const [fetched, setFetched] = useState(false)
  const historyAt = useRef(initial.history ? initial.historyAt : null)

  useEffect(() => {
    if (initial.status === 'spento') return
    let timer: number | undefined
    let inFlight = false
    let lastStart = 0
    let failures = 0
    let stopped = false

    async function tick() {
      window.clearTimeout(timer)
      if (stopped || inFlight) return
      // A pagina nascosta o offline non si chiede niente: riparte con gli eventi sotto.
      if (document.visibilityState !== 'visible' || !navigator.onLine) return
      inFlight = true
      lastStart = Date.now()
      setLoading(true)
      let wait = POLL_MS
      try {
        const query = historyAt.current ? `?storia=${encodeURIComponent(historyAt.current)}` : ''
        const res = await fetch(`/api/energia${query}`, { cache: 'no-store' })
        // Sessione di Casa Nostra scaduta: il proxy rimanda alla vetrina.
        if (res.redirected) throw new Error('sessione scaduta')
        const data: unknown = await res.json()
        if (!isSnapshot(data)) throw new Error('risposta inattesa')
        // Senza `history` la serie è quella che si ha già: si tiene.
        if ('history' in data) historyAt.current = data.history ? data.historyAt : null
        setSnapshot((prev) => ('history' in data ? data : { ...data, history: prev.history }))
        setFetched(true)
        if (data.status === 'spento') stopped = true
        failures = data.status === 'ok' ? 0 : failures + 1
        if (data.retryAt) wait = Math.max(wait, Date.parse(data.retryAt) - Date.now())
      } catch {
        failures += 1
      } finally {
        inFlight = false
        setLoading(false)
      }
      if (failures) wait = Math.max(wait, POLL_MS * 2 ** Math.min(failures, 5))
      if (!stopped) timer = window.setTimeout(tick, Math.min(wait, MAX_WAIT_MS))
    }

    function wake() {
      if (Date.now() - lastStart >= MIN_GAP_MS) tick()
    }

    tick()
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('focus', wake)
    window.addEventListener('online', wake)
    return () => {
      stopped = true
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('focus', wake)
      window.removeEventListener('online', wake)
    }
  }, [initial.status])

  return { snapshot, loading, fetched }
}

/** L'ora del client, rinfrescata ogni 5 s; null finché la pagina non è idratata. */
function useNow() {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    const update = () => setNow(Date.now())
    update()
    const timer = window.setInterval(update, 5000)
    return () => window.clearInterval(timer)
  }, [])
  return now
}

function StatusNotice({ snapshot }: { snapshot: EnergySnapshot }) {
  const retry = snapshot.retryAt ? `alle ${formatTime(snapshot.retryAt)}` : 'tra poco'
  const notice = {
    ok: null,
    spento: { Icon: Info, text: 'Il collegamento con Fastweb Power Control non è ancora configurato.' },
    captcha: { Icon: ShieldAlert, text: `Fastweb ha chiesto una verifica anti-robot. Per non insistere riprovo ${retry}.` },
    rifiutato: { Icon: ShieldAlert, text: `Fastweb non ha accettato le credenziali MyFastweb. Riprovo ${retry}; se la password è cambiata va aggiornata anche qui.` },
    errore: { Icon: CloudOff, text: `Fastweb non risponde in questo momento. Riprovo ${retry}${snapshot.realtime ? ' e intanto mostro l’ultima lettura' : ''}.` },
  }[snapshot.status]
  if (!notice) return null
  return (
    <Card role="status" className="flex items-start gap-3 px-4 py-3.5 text-sm">
      <notice.Icon className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden />
      <p>{notice.text}</p>
    </Card>
  )
}

export function EnergiaShell({ initial }: { initial: EnergySnapshot }) {
  const { snapshot, loading, fetched } = useEnergyPolling(initial)
  const now = useNow()
  const [open, setOpen] = useState<'apparecchi' | 'avvisi' | null>(null)
  const { realtime, realtimeAt, details } = snapshot
  const stale = now !== null && realtimeAt !== null && now - Date.parse(realtimeAt) > STALE_MS
  const live = snapshot.status === 'ok' && !stale && realtime !== null
  const appliances = details ? byConsumption(details.appliances) : []

  return (
    <div className="flex flex-col gap-3 px-4">
      <PageHeader title="Energia" subtitle={snapshot.status === 'spento' ? undefined : (
        <p className="tabular-nums">
          {/* L'ora si conosce solo sul telefono: prima, lo spazio resta occupato. */}
          {realtimeAt && now !== null ? `${live ? 'In diretta' : 'Ultima lettura'}, ${agoLabel(realtimeAt, now)}` : '\u00a0'}
          {loading && <span className="sr-only">, aggiornamento in corso</span>}
        </p>
      )} />

      <StatusNotice snapshot={snapshot} />

      {details?.plugOnline === false && (
        <div role="status" className="flex items-start gap-3 rounded-card bg-warning-muted px-4 py-3.5 text-sm text-warning-soft">
          <Unplug className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p>La presa Power Control non risponde: controlla che sia collegata e accesa. Finché non torna, le letture si fermano.</p>
        </div>
      )}

      {snapshot.status !== 'spento' && (
        <div className="grid gap-3 lg:grid-cols-2">
          <Card className="px-4 py-4.5 lg:col-span-2">
            {realtime ? (
              <PowerMeter reading={realtime} stale={stale || snapshot.status !== 'ok'} />
            ) : (
              <div aria-hidden>
                <Skeleton className="h-4 w-44 rounded-md" />
                <Skeleton className="mt-2 h-12 w-36" />
                <Skeleton className="mt-3.5 h-8.5 rounded-[9px]" />
              </div>
            )}
          </Card>

          <Card className="min-w-0 p-4">
            {snapshot.history?.points.length ? (
              <PowerHistoryChart
                history={snapshot.history}
                live={realtime && realtimeAt ? { at: realtimeAt, watts: realtime.watts } : null}
                limitKw={realtime?.limitKw ?? null}
                stale={stale || snapshot.status !== 'ok'}
              />
            ) : (
              <EmptyCard title="Ultime 6 ore" loaded={fetched || snapshot.historyAt !== null} text="Fastweb non ha ancora la potenza delle ultime ore." />
            )}
          </Card>

          <Card className="min-w-0 p-4">
            {details?.days.length ? (
              <DailyBars days={details.days} weekKwh={details.weekKwh} previousWeekKwh={details.previousWeekKwh} />
            ) : (
              <EmptyCard title="Ultimi 7 giorni" loaded={details !== null} text="Fastweb non ha ancora consumi giornalieri da mostrare." />
            )}
          </Card>

          {details && (
            <Panel className="lg:col-span-2">
              <ListRow title="Per apparecchio" onClick={appliances.length ? () => setOpen('apparecchi') : undefined}
                subtitle={appliances.length ? appliances.slice(0, 3).map((a) => a.name).join(', ') : 'Fastweb non li ha ancora riconosciuti'}
                trailing={appliances.length > 0 && <Chevron />} />
              <ListRow title="Avvisi di distacco" onClick={details.notices.length ? () => setOpen('avvisi') : undefined}
                subtitle={noticesSummary(details)} trailing={details.notices.length > 0 && <Chevron />} />
            </Panel>
          )}
        </div>
      )}

      {snapshot.status !== 'spento' && (
        <p className="px-1 text-detail text-muted">
          Letture di Fastweb Power Control. La potenza si aggiorna ogni 15 secondi mentre questa pagina è aperta, i consumi ogni mezz’ora.
        </p>
      )}

      <Sheet open={open === 'apparecchi'} onOpenChange={() => setOpen(null)} title="Per apparecchio" description="Stima di Fastweb sugli ultimi 7 giorni.">
        <div className="mx-4 rounded-card bg-surface p-4"><ApplianceList appliances={appliances} /></div>
      </Sheet>
      <Sheet open={open === 'avvisi'} onOpenChange={() => setOpen(null)} title="Avvisi di distacco" description="Interruzioni e distacchi registrati da Power Control.">
        <Panel className="mx-4"><NoticeList notices={details?.notices ?? []} /></Panel>
      </Sheet>
    </div>
  )
}

function Chevron() {
  return <ChevronRight className="size-4.5 text-muted" strokeWidth={2.2} aria-hidden />
}

function noticesSummary({ notices }: EnergyDetails) {
  if (!notices.length) return 'Nessuno: il contatore non ha staccato'
  const last = notices.find((n) => n.at)?.at
  return `${notices.length === 1 ? 'Uno' : notices.length}${last ? `, ${notices.length === 1 ? 'il' : 'l’ultimo il'} ${formatDateShort(last)}` : ''}`
}

function NoticeList({ notices }: { notices: LoadNotice[] }) {
  return notices.map((notice, i) => {
    // Un'interruzione della rete non dipende da casa; il resto sì.
    const Icon = notice.type === 'provider_disconnection' ? ZapOff : TriangleAlert
    return (
      <div key={`${notice.at}-${i}`} className="flex gap-3 px-4 py-3 text-sm">
        <Icon className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden />
        <div className="min-w-0">
          <p className="text-row font-bold">{notice.title}</p>
          {notice.at && <p className="text-detail text-muted">{formatDateTime(notice.at)}</p>}
          {notice.text && <p className="mt-1 text-muted">{notice.text}</p>}
        </div>
      </div>
    )
  })
}

/** Una card senza dati: il perché, o l'attesa se la prima risposta non è ancora arrivata. */
function EmptyCard({ title, loaded, text }: { title: string; loaded: boolean; text: string }) {
  return (
    <>
      <h2 className="text-row font-extrabold">{title}</h2>
      {loaded ? <p className="mt-1.5 text-sm text-muted">{text}</p> : <Skeleton className="mt-4 h-30" />}
    </>
  )
}