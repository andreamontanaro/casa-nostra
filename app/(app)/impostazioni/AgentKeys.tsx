'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { Check, Copy } from 'lucide-react'
import { createAgentKeyAction, revokeAgentKeyAction } from '@/app/actions/mcp-keys'
import { Button } from '@/components/ui/Button'
import { Panel } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { RadioRow } from '@/components/ui/RadioRow'
import { formatDay, romeDateKey, todayISO } from '@/lib/fmt'
import { toast } from '@/lib/toast'

export interface AgentKey {
  id: string
  name: string
  key_hint: string
  can_write: boolean
  last_used_at: string | null
}

const OFFLINE = { error: 'Connessione interrotta. Riprova tra un momento.' }

/**
 * Le chiavi con cui gli agenti AI si collegano a `/api/mcp`. Una chiave nuova
 * si vede una volta sola: finché è sullo schermo il resto del foglio sparisce,
 * così non si chiude per sbaglio pensando ad altro.
 */
export function AgentKeys({ keys }: { keys: AgentKey[] }) {
  const [name, setName] = useState('')
  const [canWrite, setCanWrite] = useState(false)
  const [error, setError] = useState<string>()
  const [created, setCreated] = useState<string | null>(null)
  const [revoking, setRevoking] = useState<AgentKey | null>(null)
  const [pending, startTransition] = useTransition()
  const url = `${window.location.origin}/api/mcp`

  function create(event: React.FormEvent) {
    event.preventDefault()
    startTransition(async () => {
      const result: { key?: string; error?: string } = await createAgentKeyAction({ name, canWrite }).catch(() => OFFLINE)
      setError(result.error)
      if (!result.key) return
      setCreated(result.key)
      setName('')
      setCanWrite(false)
    })
  }

  function revoke(key: AgentKey) {
    startTransition(async () => {
      const result: { error?: string } = await revokeAgentKeyAction(key.id).catch(() => OFFLINE)
      if (result.error) toast.error(result.error)
      else toast.success('Chiave revocata')
      setRevoking(null)
    })
  }

  if (created) {
    return (
      <div className="flex flex-col gap-4 px-4 pt-1">
        <p className="px-1 text-sm text-muted">Copiala adesso: non si potrà più rivedere. Chi ha questa chiave agisce a tuo nome.</p>
        <CopyField label="Chiave" text={created} />
        <CopyField label="Indirizzo" text={url} />
        <Button size="lg" className="w-full" onClick={() => setCreated(null)}>L’ho copiata</Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5 px-4 pt-1">
      <p className="px-1 text-sm text-muted">
        Collega un agente AI a Casa Nostra con il protocollo MCP. Ogni agente ha la sua chiave e agisce a tuo nome.
      </p>
      <CopyField label="Indirizzo del server MCP" text={url} />

      {keys.length > 0 && (
        <Panel>
          {keys.map((key) => (
            <div key={key.id} className="flex min-h-15 items-center gap-3 py-1.5 pr-1.5 pl-3.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-row font-bold">{key.name}</p>
                <p className="text-detail text-muted">
                  …{key.key_hint} · {key.can_write ? 'legge e scrive' : 'solo lettura'} · {key.last_used_at ? `usata ${formatDay(romeDateKey(key.last_used_at), todayISO())}` : 'mai usata'}
                </p>
              </div>
              <button type="button" onClick={() => setRevoking(key)} aria-label={`Revoca ${key.name}`} className="min-h-11 shrink-0 px-2.5 text-sm font-bold text-destructive">Revoca</button>
            </div>
          ))}
        </Panel>
      )}

      <form onSubmit={create} className="flex flex-col gap-3">
        <Input label="Nome della nuova chiave" name="agent_key_name" autoComplete="off" placeholder="Claude" maxLength={40}
          value={name} onChange={(e) => setName(e.target.value)} disabled={pending} error={error} />
        <div role="radiogroup" aria-label="Cosa può fare" className="flex flex-col gap-2">
          <RadioRow name="agent_key_access" checked={!canWrite} onSelect={() => setCanWrite(false)} disabled={pending}
            title="Solo lettura" hint="Vede saldo, spese, lista, faccende" />
          <RadioRow name="agent_key_access" checked={canWrite} onSelect={() => setCanWrite(true)} disabled={pending}
            title="Legge e scrive" hint="Può anche aggiungere ed eliminare" />
        </div>
        <Button type="submit" size="lg" loading={pending && !revoking} className="w-full">Crea chiave</Button>
      </form>

      <Dialog
        open={revoking !== null}
        onClose={() => setRevoking(null)}
        title={`Revocare «${revoking?.name ?? ''}»?`}
        description="L’agente che la usa smette subito di funzionare. Per ricollegarlo servirà una chiave nuova."
        confirmLabel="Revoca"
        confirmVariant="destructive"
        onConfirm={() => revoking && revoke(revoking)}
        loading={pending}
      />
    </div>
  )
}

function CopyField({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Non riesco a copiare. Seleziona il testo a mano.')
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <p className="px-1 text-detail font-semibold text-muted">{label}</p>
      <div className="flex items-center gap-2 rounded-field bg-surface py-1 pr-1 pl-3.5">
        <code className="min-w-0 flex-1 py-1.5 text-sm break-all select-all">{text}</code>
        <button type="button" onClick={copy} aria-label={`Copia: ${label}`} className="flex size-11 shrink-0 items-center justify-center rounded-[.8125rem] bg-accent-muted text-accent-soft">
          {copied ? <Check className="size-4.5" strokeWidth={2.6} aria-hidden /> : <Copy className="size-4.5" aria-hidden />}
        </button>
        <span role="status" className="sr-only">{copied ? 'Copiato' : ''}</span>
      </div>
    </div>
  )
}
