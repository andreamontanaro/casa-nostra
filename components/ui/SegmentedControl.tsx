'use client'

import { useId } from 'react'
import { motion } from 'motion/react'
import { springLayout } from '@/lib/motion'
import { cn } from '@/lib/utils'
export interface SegmentedOption { value: string; label: string; className?: string }
interface Props {
  groupId: string; value: string; onChange: (value: string) => void
  options: SegmentedOption[]; className?: string; disabled?: boolean; label?: string
}
export function SegmentedControl({ groupId, value, onChange, options, className, disabled, label = 'Scegli un’opzione' }: Props) {
  const lens = useId()
  return <div role="group" aria-label={label} id={groupId} className={cn('flex gap-1 rounded-[1.6rem] glass-track p-1', className)}>
    {options.map((option) => <button key={option.value} type="button" aria-pressed={value === option.value} disabled={disabled}
      onClick={() => onChange(option.value)}
      className={cn('relative min-h-11 min-w-0 flex-1 rounded-[1.3rem] px-1 py-2 text-[clamp(.75rem,3.55vw,.875rem)] [overflow-wrap:anywhere] font-semibold transition-colors disabled:opacity-50',
        value === option.value ? 'text-accent' : 'text-muted hover:text-foreground', option.className)}>
      {value === option.value && <motion.span aria-hidden layoutId={lens} transition={springLayout}
        className="glass-control absolute inset-0 rounded-[inherit]" />}
      <span className="relative">{option.label}</span>
    </button>)}
  </div>
}
