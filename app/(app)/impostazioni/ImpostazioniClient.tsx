'use client'

import { useState, useTransition } from 'react'
import { Bell, Bot, ChevronRight, House, KeyRound, LogOut, Mail, Send, SlidersHorizontal, SprayCan, type LucideIcon } from 'lucide-react'
import { logout } from '@/app/actions/auth'
import { setNotifyHourAction } from '@/app/actions/subscriptions'
import { Avatar } from '@/components/ui/Avatar'
import { Card, Panel, SectionTitle } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { FIELD_CLASS } from '@/components/ui/Input'
import { Sheet } from '@/components/ui/Sheet'
import { REMINDER_DAYS_BEFORE } from '@/lib/subscriptions/schedule'
import { ACCENTS, DEFAULT_ACCENT, type Accent } from '@/lib/theme'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import type { Tables } from '@/types/database'
import { AgentKeys, type AgentKey } from './AgentKeys'
import { ColorPicker } from './ColorPicker'
import { PasswordForm } from './PasswordForm'
import { ProfileForm } from './ProfileForm'
import { TelegramForm } from './TelegramForm'

type Panels = 'nome' | 'regole' | 'telegram' | 'ora' | 'agenti' | 'password'

const hourLabel = (hour: number) => `${String(hour).padStart(2, '0')}:00`

interface Props {
  meId: string
  email: string
  profiles: Tables<'profiles'>[]
  colors: Record<string, Accent>
  /** L'ora di addebiti e promemoria degli abbonamenti; `null` se non si legge. */
  notifyHour: number | null
  /** Le proprie chiavi per gli agenti AI; `null` se non si leggono. */
  agentKeys: AgentKey[] | null
  telegramConfigured: boolean
  /** Quello che vale solo su questo telefono: tema e installazione. */
  device: React.ReactNode
}

/**
 * Chi sei e il tuo colore in cima, poi righe: quelle con la freccia aprono un
 * foglio, le altre dicono soltanto. Le regole di casa si leggono ma non si
 * cambiano: stanno nel database, e ogni spesa può comunque dividersi in modo
 * diverso.
 */
export function ImpostazioniClient({ meId, email, profiles, colors, notifyHour, agentKeys, telegramConfigured, device }: Props) {
  const [open, setOpen] = useState<Panels | null>(null)
  const [leaving, setLeaving] = useState(false)
  const [pending, startTransition] = useTransition()

  const me = profiles.find((p) => p.id === meId)
  const other = profiles.find((p) => p.id !== meId)
  const [color, setColor] = useState<Accent>(colors[meId] ?? DEFAULT_ACCENT)
  const otherName = other?.display_name ?? 'l’altra persona'
  const mine = me?.higher_income ? 60 : 40
  const fromHome = profiles.filter((p) => p.works_from_home).map((p) => p.id === meId ? 'Tu' : p.display_name)
  const close = () => setOpen(null)

  return (
    <>
      <Card className="p-3.5">
        <div className="flex items-center gap-3">
          <Avatar name={me?.display_name} color={color} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-title leading-5.5 font-extrabold">{me?.display_name ?? 'Il tuo profilo'}</p>
            <p className="text-sm text-muted">Il tuo colore: {ACCENTS.find((a) => a.id === color)?.label}</p>
          </div>
          <button type="button" onClick={() => setOpen('nome')} className="min-h-11 px-2 text-sm font-bold text-accent">Modifica</button>
        </div>
        <ColorPicker value={color} onChange={setColor}
          taken={other && colors[other.id] ? { color: colors[other.id], name: other.display_name } : null} />
      </Card>

      <Group title="Le regole di casa">
        <Row icon={SlidersHorizontal} label="Divisione" value={`${mine} tu, ${100 - mine} ${otherName}`} onClick={() => setOpen('regole')} />
        <Row icon={House} label="Affitto" value="a metà" />
        <Row icon={SprayCan} label="Bonus faccende" value={fromHome.length ? `${fromHome.join(' e ')}, lun–ven` : 'nessuno'} />
      </Group>

      <Group title="Avvisi" id="avvisi">
        <Row icon={Send} label="Telegram" value={!telegramConfigured ? 'Non attivo' : me?.telegram_user_id ? 'Collegato' : 'Da collegare'} onClick={() => setOpen('telegram')} />
        {notifyHour !== null && (
          <Row icon={Bell} label="Abbonamenti" value={telegramConfigured ? `${REMINDER_DAYS_BEFORE} giorni prima, ${hourLabel(notifyHour)}` : `dalle ${hourLabel(notifyHour)}`} onClick={() => setOpen('ora')} />
        )}
      </Group>

      {agentKeys && (
        <Group title="Collegamenti">
          <Row icon={Bot} label="Agenti AI" value={agentKeys.length === 0 ? 'Nessuno' : agentKeys.length === 1 ? '1 chiave' : `${agentKeys.length} chiavi`} onClick={() => setOpen('agenti')} />
        </Group>
      )}

      {device}

      <Group title="Account">
        <Row icon={Mail} label="Email" value={email} />
        <Row icon={KeyRound} label="Password" value="Cambia" onClick={() => setOpen('password')} />
        <Row icon={LogOut} label="Esci" onClick={() => setLeaving(true)} />
      </Group>

      <Sheet open={open === 'nome'} onOpenChange={close} title="Il tuo nome">
        <ProfileForm currentDisplayName={me?.display_name ?? ''} onDone={close} />
      </Sheet>

      <Sheet open={open === 'regole'} onOpenChange={close} title="Come dividete le spese">
        <div className="flex flex-col gap-4 px-4 pt-1">
          <p className="px-1 font-display text-2xl leading-8 font-bold tracking-[-.02em]">
            Su 100&nbsp;€ di spesa tu ne metti {mine}, {otherName} {100 - mine}.
          </p>
          <div className="flex h-23 gap-[3px] overflow-hidden rounded-card">
            <Share name="Tu" value={mine} className="bg-accent text-accent-foreground" />
            <Share name={otherName} value={100 - mine} accent={other && colors[other.id]} className="bg-accent-mid text-[#15211c]" />
          </div>
          <p className="px-1 text-sm text-muted">
            Vale per tutte le categorie tranne l’affitto, che è a metà. In ogni spesa potete scegliere una divisione diversa.
          </p>
        </div>
      </Sheet>

      <Sheet open={open === 'telegram'} onOpenChange={close} title="Telegram">
        <TelegramForm currentTelegramId={me?.telegram_user_id ?? null} configured={telegramConfigured} onDone={close} />
      </Sheet>

      {notifyHour !== null && (
        <Sheet open={open === 'ora'} onOpenChange={close} title="Avvisi degli abbonamenti">
          <NotifyHour hour={notifyHour} telegramConfigured={telegramConfigured} />
        </Sheet>
      )}

      {agentKeys && (
        <Sheet open={open === 'agenti'} onOpenChange={close} title="Agenti AI">
          <AgentKeys keys={agentKeys} />
        </Sheet>
      )}

      <Sheet open={open === 'password'} onOpenChange={close} title="Cambia password">
        <PasswordForm onDone={close} />
      </Sheet>

      <Dialog
        open={leaving}
        onClose={() => setLeaving(false)}
        title="Vuoi uscire?"
        description="Per rientrare serviranno di nuovo email e password."
        confirmLabel="Esci"
        confirmVariant="destructive"
        onConfirm={() => startTransition(() => logout())}
        loading={pending}
      />
    </>
  )
}

function Group({ title, id, children }: { title: string; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="flex flex-col gap-2">
      <SectionTitle title={title} />
      <Panel>{children}</Panel>
    </section>
  )
}

/** Con `onClick` è un bottone con la freccia; senza, una riga da leggere. */
function Row({ icon: Icon, label, value, onClick }: { icon: LucideIcon; label: string; value?: string; onClick?: () => void }) {
  const content = (
    <>
      <Icon className="size-5 shrink-0 text-muted" aria-hidden />
      <span className="shrink-0 text-row font-bold">{label}</span>
      <span className="min-w-0 flex-1 truncate text-right text-sm text-muted">{value}</span>
      {onClick && <ChevronRight className="-ml-1.5 size-4.5 shrink-0 text-muted" strokeWidth={2.2} aria-hidden />}
    </>
  )
  const base = 'flex min-h-12.5 w-full items-center gap-3 px-3.5 text-left'
  return onClick
    ? <button type="button" onClick={onClick} className={cn(base, 'active:bg-surface-raised focus-visible:-outline-offset-3')}>{content}</button>
    : <div className={base}>{content}</div>
}

function Share({ name, value, accent, className }: { name: string; value: number; accent?: Accent; className: string }) {
  return (
    <div data-accent={accent} style={{ width: `${value}%` }} className={cn('flex min-w-0 flex-col justify-end px-3.5 py-3', className)}>
      <span className="truncate text-sm font-bold">{name}</span>
      <span className="font-display text-[2rem] leading-8.5 font-bold tracking-[-.02em] tabular-nums">{value}</span>
    </div>
  )
}

/** L'ora di addebiti e promemoria: una sola, uguale per tutti e due. */
function NotifyHour({ hour, telegramConfigured }: { hour: number; telegramConfigured: boolean }) {
  const [value, setValue] = useState(hour)
  const [pending, startTransition] = useTransition()

  function change(next: number) {
    const previous = value
    setValue(next)
    startTransition(async () => {
      const result = await setNotifyHourAction(next).catch(() => ({ error: 'Connessione interrotta. Riprova tra un momento.' }))
      if (result.error) {
        setValue(previous)
        toast.error(result.error)
      } else toast.success(`Addebiti e promemoria dalle ${hourLabel(next)}`)
    })
  }

  return (
    <div className="flex flex-col gap-3 px-4 pt-1">
      <label className="flex flex-col gap-1.5">
        <span className="px-1 text-detail font-semibold text-muted">A che ora</span>
        <select value={value} disabled={pending} onChange={(e) => change(Number(e.target.value))} className={cn(FIELD_CLASS, 'font-bold tabular-nums')}>
          {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
        </select>
      </label>
      <p className="px-1 text-sm text-muted">
        Da quest’ora gli abbonamenti del giorno diventano spese.{' '}
        {telegramConfigured
          ? `Nel gruppo Telegram arrivano l’addebito e, ${REMINDER_DAYS_BEFORE} giorni prima, un promemoria.`
          : 'Telegram non è attivo, quindi non arrivano avvisi.'}{' '}
        Vale per tutti e due.
      </p>
    </div>
  )
}
