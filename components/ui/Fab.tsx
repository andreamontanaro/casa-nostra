'use client'

import { Plus } from 'lucide-react'

/** Il + in basso a destra: aggiunge, e solo quello. Una schermata ne ha al massimo uno. */
export function Fab({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={label}
      className="app-fab hide-on-keyboard flex size-14 items-center justify-center rounded-card bg-accent text-accent-foreground shadow-fab transition-transform duration-100 active:scale-95">
      <Plus className="size-7" strokeWidth={2.4} aria-hidden />
    </button>
  )
}
