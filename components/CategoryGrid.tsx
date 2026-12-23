'use client'

import { CategoryIcon } from '@/components/CategoryIcon'
import { CATEGORY_LABELS } from '@/lib/fmt'
import { cn } from '@/lib/utils'
import type { Constants } from '@/types/database'

type Category = (typeof Constants.public.Enums.expense_category)[number]

/** Le categorie nell'ordine in cui si usano, non in quello del database. */
const ORDER: Category[] = ['spesa_alimentare', 'ristorazione', 'bolletta', 'trasporti', 'casa_arredo', 'affitto', 'abbonamento', 'viaggi', 'altro']

/** Le nove categorie, tutte a vista: si sceglie con un tocco. */
export function CategoryGrid({ value, onChange, disabled, className }: {
  value: string
  onChange: (category: Category) => void
  disabled?: boolean
  className?: string
}) {
  return (
    <div role="group" aria-label="Categoria" className={cn('grid auto-rows-fr grid-cols-3 gap-1.5', className)}>
      {ORDER.map((category) => (
        <button key={category} type="button" disabled={disabled} aria-pressed={value === category} onClick={() => onChange(category)}
          className={cn('flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-field border-2 text-detail leading-4 font-bold transition-colors disabled:opacity-50',
            value === category ? 'border-accent bg-accent-muted' : 'border-transparent bg-surface active:bg-surface-raised')}>
          <CategoryIcon category={category} size="sm" className="h-6 bg-transparent" />
          <span className="w-full truncate px-0.5 text-center">{CATEGORY_LABELS[category]}</span>
        </button>
      ))}
    </div>
  )
}
