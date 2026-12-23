/**
 * I gruppi dell'elenco di Spese: vicino a oggi si va per giorni e settimane,
 * poi per mesi. Le date sono chiavi `YYYY-MM-DD` nel fuso della casa, quindi
 * si confrontano come testo. `tests/history-groups.test.mjs`.
 */
export interface HistoryGroup {
  key: string
  title: string
  /** Il titolo dice già il giorno: le righe non lo ripetono. */
  single: boolean
}

const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']

function shift(day: string, days: number) {
  const date = new Date(`${day}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** Il lunedì della settimana di quel giorno. */
function monday(day: string) {
  return shift(day, -((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7))
}

export function historyGroup(day: string, today: string): HistoryGroup {
  if (day === today) return { key: 'oggi', title: 'Oggi', single: true }
  if (day > today) return { key: 'future', title: 'In arrivo', single: false }
  if (day === shift(today, -1)) return { key: 'ieri', title: 'Ieri', single: true }
  const week = monday(today)
  if (day >= week) return { key: 'settimana', title: 'Questa settimana', single: false }
  if (day >= shift(week, -7)) return { key: 'scorsa', title: 'Settimana scorsa', single: false }
  const month = day.slice(0, 7)
  const name = MONTHS[Number(day.slice(5, 7)) - 1]
  if (month === today.slice(0, 7)) return { key: month, title: `Inizio ${name}`, single: false }
  const title = name.charAt(0).toUpperCase() + name.slice(1)
  return { key: month, title: day.slice(0, 4) === today.slice(0, 4) ? title : `${title} ${day.slice(0, 4)}`, single: false }
}

/** «Dicembre 2026» da `2026-12`. */
export function monthTitle(month: string) {
  const name = MONTHS[Number(month.slice(5, 7)) - 1] ?? ''
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${month.slice(0, 4)}`
}
