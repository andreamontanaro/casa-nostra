'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowUp } from 'lucide-react'
import { FullSheetHeader, Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import dynamic from 'next/dynamic'
import { ASSISTANT_OPEN_EVENT } from '@/lib/assistant/ui'

// Il parser Markdown serve solo alla prima risposta, non all'avvio dell'app.
const Markdown = dynamic(() => import('@/components/ui/Markdown').then((mod) => mod.Markdown), {
  loading: () => <Spinner size="sm" />,
})

type ChatMessage = { role: 'user' | 'assistant'; text: string }

// Stesso marcatore emesso dal route /api/assistant quando crea una spesa: lo
// rimuoviamo dal testo e lo usiamo per rinfrescare la pagina sottostante.
const NUL = String.fromCharCode(0)
const REFRESH_SENTINEL = `${NUL}REFRESH${NUL}`
// Marcatori che racchiudono il testo dell'azione in corso (vedi /api/assistant):
// fra ACTION_OPEN e ACTION_CLOSE c'è la frase da mostrare al posto di "Sto pensando…".
const ACTION_OPEN = `${NUL}ACTION${NUL}`
const ACTION_CLOSE = `${NUL}/ACTION${NUL}`
// Marcatori "di controllo" che possono comparire nello stream: se il buffer termina
// con un loro prefisso parziale, aspettiamo altri dati prima di interpretarlo.
const CONTROL_MARKERS = [REFRESH_SENTINEL, ACTION_OPEN]

const EXPENSE_SUGGESTIONS = [
  'Cosa manca nella lista della spesa?',
  'Riepilogo delle spese di questo mese',
  'Chi deve quanto, in questo momento?',
  'Su cosa stiamo spendendo di più?',
]

const EXPENSE_GREETING =
  'Ciao! Sono l\'assistente di Casa Nostra. Posso aiutarti con le vostre spese: ' +
  'chiedimi un riepilogo, cosa avete comprato, chi deve quanto, o di guardare uno scontrino.'

export function AssistantChat() {
  const router = useRouter()

  const greeting = EXPENSE_GREETING
  const suggestions = EXPENSE_SUGGESTIONS

  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  // Frase "in tempo reale" mostrata mentre l'assistente usa uno strumento; null = nessuna.
  const [action, setAction] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const inFlight = useRef(false)
  const [failure, setFailure] = useState<string | null>(null)

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ block: 'end', behavior: 'instant' })
  }, [messages, loading, action])

  async function send(text: string) {
    const trimmed = text.trim()
    if (!trimmed || inFlight.current) return
    inFlight.current = true
    setFailure(null)

    const history: ChatMessage[] = [...messages, { role: 'user', text: trimmed }]
    setMessages(history)
    setInput('')
    setLoading(true)
    setAction(null)

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: history.map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            text: m.text,
          })),
        }),
      })

      if (res.redirected) {
        throw new Error('Sessione scaduta. Ricarica la pagina e riprova.')
      }

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => null)
        throw new Error(data?.error ?? 'Assistente non disponibile al momento.')
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let started = false
      let needsRefresh = false

      // Appende testo "vero" alla bolla dell'assistente: al primo pezzo crea la bolla,
      // spegne lo spinner e azzera l'azione in corso.
      const appendText = (text: string) => {
        if (!text) return
        if (!started) {
          started = true
          setAction(null)
          setMessages((prev) => [...prev, { role: 'assistant', text }])
          return
        }
        setMessages((prev) => {
          const next = [...prev]
          const last = next[next.length - 1]
          if (last?.role === 'assistant') {
            next[next.length - 1] = { ...last, text: last.text + text }
          }
          return next
        })
      }

      // I marcatori di controllo (refresh, azioni) possono essere spezzati tra due
      // chunk: accumuliamo in un buffer ed estraiamo testo ed eventi un pezzo alla volta.
      let buffer = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })

        let keepParsing = true
        while (keepParsing) {
          keepParsing = false
          const nul = buffer.indexOf(NUL)
          // Nessun marcatore in vista: tutto il buffer è testo.
          if (nul === -1) {
            appendText(buffer)
            buffer = ''
            break
          }
          // Emetti il testo che precede il marcatore.
          if (nul > 0) {
            appendText(buffer.slice(0, nul))
            buffer = buffer.slice(nul)
          }
          // Ora il buffer inizia con un NUL: prova a riconoscere un marcatore completo.
          if (buffer.startsWith(REFRESH_SENTINEL)) {
            needsRefresh = true
            buffer = buffer.slice(REFRESH_SENTINEL.length)
            keepParsing = true
          } else if (buffer.startsWith(ACTION_OPEN)) {
            const closeAt = buffer.indexOf(ACTION_CLOSE, ACTION_OPEN.length)
            if (closeAt === -1) break // frase non ancora completa: aspetta altri dati
            setAction(buffer.slice(ACTION_OPEN.length, closeAt))
            buffer = buffer.slice(closeAt + ACTION_CLOSE.length)
            keepParsing = true
          } else if (CONTROL_MARKERS.some((m) => m.startsWith(buffer))) {
            break // marcatore incompleto a fine buffer: aspetta altri dati
          } else {
            // NUL isolato non riconducibile a un marcatore: trattalo come testo.
            appendText(buffer[0])
            buffer = buffer.slice(1)
            keepParsing = true
          }
        }
      }
      // Flush di eventuale testo residuo (non un marcatore incompleto rimasto appeso).
      if (buffer && !buffer.startsWith(NUL)) appendText(buffer)
      // Se lo stream si chiude senza testo, evitiamo di lasciare lo spinner acceso.
      setLoading(false)
      setAction(null)
      // Una spesa è stata creata: aggiorna i Server Component della pagina sottostante.
      if (needsRefresh) router.refresh()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Connessione interrotta.'
      setFailure(message + ' Se avevi confermato una modifica, controlla il risultato prima di inviarla di nuovo.')
      setInput((current) => current || trimmed)
      router.refresh()
    } finally {
      inFlight.current = false
      setLoading(false)
      setAction(null)
    }
  }

  useEffect(() => {
    const openFromContext = (event: Event) => {
      const prompt = (event as CustomEvent<unknown>).detail
      if (typeof prompt === 'string') setInput(prompt)
      setOpen(true)
    }
    window.addEventListener(ASSISTANT_OPEN_EVENT, openFromContext)
    return () => window.removeEventListener(ASSISTANT_OPEN_EVENT, openFromContext)
  }, [])

  const empty = messages.length === 0
  return (
    <Sheet open={open} onOpenChange={setOpen} size="full">
      <FullSheetHeader title="Assistente" action={!empty && (
        <button type="button" disabled={loading} onClick={() => { setMessages([]); setFailure(null) }}
          className="min-h-11 shrink-0 px-2 text-sm font-bold text-accent disabled:text-muted">Ricomincia</button>
      )} />

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 py-3">
        <p className="px-1 text-row text-muted">{greeting}</p>
        {empty && (
          <div className="flex flex-col gap-2">
            {suggestions.map((s) => (
              <button key={s} type="button" disabled={loading} onClick={() => void send(s)}
                className="min-h-12 rounded-field bg-surface px-3.5 py-2.5 text-left text-row font-semibold active:bg-surface-raised">{s}</button>
            ))}
          </div>
        )}
        <div role="log" aria-label="Conversazione" aria-live="polite" aria-busy={loading} className="flex flex-col gap-3">
          {messages.map((m, i) => m.role === 'user' ? (
            <div key={i} className="ml-8 self-end rounded-card rounded-br-md bg-accent px-4 py-2.5 text-row break-words whitespace-pre-wrap text-accent-foreground">
              <span className="sr-only">Tu: </span>{m.text}
            </div>
          ) : (
            <div key={i} className="min-w-0 rounded-card bg-surface px-4 py-3 text-row break-words">
              <span className="sr-only">Assistente: </span>
              <Markdown onNavigate={() => setOpen(false)}>{m.text || '…'}</Markdown>
            </div>
          ))}
        </div>
        {loading && <div role="status" className="flex items-center gap-2 px-1 text-sm text-muted"><Spinner size="sm" />{action ?? 'Sto preparando la risposta…'}</div>}
        {failure && <p role="alert" className="rounded-card bg-warning-muted px-4 py-3 text-sm text-warning-soft">{failure}</p>}
        <div ref={scrollRef} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); void send(input) }} className="shrink-0 border-t border-border bg-surface px-4 pt-2.5 pb-[max(.625rem,var(--safe-bottom))]">
        <div className="flex items-end rounded-2xl bg-surface-raised pr-1 pl-4 has-[textarea:focus-visible]:outline-3 has-[textarea:focus-visible]:outline-accent">
          {/* Cresce con il testo fino a cinque righe, dove il browser lo sa fare. */}
          <textarea ref={inputRef} data-autofocus aria-label="Messaggio per l’assistente" rows={1} value={input}
            onChange={(e) => setInput(e.target.value)} placeholder="Scrivi una domanda" enterKeyHint="send" autoCapitalize="sentences"
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(input) } }}
            className="field-sizing-content max-h-34 min-h-13 min-w-0 flex-1 resize-none bg-transparent py-3.5 text-base leading-6 font-medium outline-none placeholder:text-muted placeholder:opacity-100" />
          <Button type="submit" disabled={loading || !input.trim()} aria-label="Invia messaggio" className="my-1 size-11 min-h-11 shrink-0 rounded-[.8125rem] px-0 disabled:bg-surface-sunken">
            <ArrowUp className="size-5.5" strokeWidth={2.5} aria-hidden />
          </Button>
        </div>
      </form>
    </Sheet>
  )
}
