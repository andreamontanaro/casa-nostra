import {
  AirVent,
  CookingPot,
  Flame,
  Lightbulb,
  Microwave,
  Plug,
  Refrigerator,
  Tv,
  WashingMachine,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { formatKwh } from '@/lib/fmt'
import type { ApplianceConsumption } from '@/lib/energy/readings'

// Icona per codice di Fastweb; per un codice nuovo si prova con il nome.
const ICON_BY_CODE: Record<string, LucideIcon> = {
  fridge: Refrigerator,
  washing_machine: WashingMachine,
  dishwasher: WashingMachine,
  dryer: WashingMachine,
  oven: CookingPot,
  cooking: CookingPot,
  microwave: Microwave,
  boiler: Flame,
  water_heater: Flame,
  air_conditioning: AirVent,
  heat_pump: AirVent,
  consumer_electronics_illumination: Lightbulb,
  standby: Plug,
  always_on: Plug,
  other: Zap,
}

const ICONS: [RegExp, LucideIcon][] = [
  [/frig|congel|freezer/i, Refrigerator],
  [/lavatr|lavastov|lavastovigl|asciug/i, WashingMachine],
  [/micro/i, Microwave],
  [/forno|piano|cucin|induz/i, CookingPot],
  [/scald|boiler|stufa|riscald/i, Flame],
  [/clima|condiz|pompa/i, AirVent],
  [/tv|televis|intratten/i, Tv],
  [/luc|illumin/i, Lightbulb],
  [/stand.?by|attesa/i, Plug],
]

function iconFor({ code, name }: ApplianceConsumption): LucideIcon {
  return (code && ICON_BY_CODE[code]) || ICONS.find(([pattern]) => pattern.test(name))?.[1] || Zap
}

/** Dal più al meno energivoro. */
export function byConsumption(appliances: ApplianceConsumption[]): ApplianceConsumption[] {
  return [...appliances].sort((a, b) => b.kwh - a.kwh)
}

/**
 * Ripartizione per apparecchio: nome, kWh e quota sul totale, con una barra
 * nella stessa tinta per tutti (una sola misura, la quantità). Ogni riga dice
 * tutto anche senza la barra.
 */
export function ApplianceList({ appliances }: { appliances: ApplianceConsumption[] }) {
  const sorted = byConsumption(appliances)
  const total = sorted.reduce((sum, a) => sum + a.kwh, 0)
  const max = Math.max(...sorted.map((a) => a.kwh), 0.1)

  return (
    <ul className="flex flex-col gap-4">
      {sorted.map((appliance) => {
        const Icon = iconFor(appliance)
        const share = total > 0 ? Math.round((appliance.kwh / total) * 100) : 0
        return (
          <li key={appliance.code ?? appliance.name} className="flex items-center gap-3">
            <Icon className="size-5.5 shrink-0 text-muted" aria-hidden />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3 text-row">
                <span className="min-w-0 font-bold">{appliance.name}</span>
                <span className="shrink-0 font-bold tabular-nums">
                  {formatKwh(appliance.kwh)} <span className="font-medium text-muted">{share}%</span>
                </span>
              </div>
              <div aria-hidden className="mt-1.5 h-2.5 overflow-hidden rounded-[4px] bg-surface-raised">
                <div className="h-full bg-accent" style={{ width: `${(appliance.kwh / max) * 100}%` }} />
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
