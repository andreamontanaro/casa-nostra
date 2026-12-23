'use client'

import { useSyncExternalStore } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'
import { SEGMENTED_TRACK, segmentClass } from '@/components/ui/SegmentedControl'
import { syncThemeColor } from '@/lib/theme'

type Theme = 'light' | 'dark' | 'system'
const options = [
  { value: 'system', label: 'Sistema', icon: Monitor },
  { value: 'light', label: 'Chiaro', icon: Sun },
  { value: 'dark', label: 'Scuro', icon: Moon },
] as const

function readTheme(): Theme {
  const value = document.documentElement.dataset.theme
  return value === 'light' || value === 'dark' ? value : 'system'
}

function subscribe(callback: () => void) {
  const observer = new MutationObserver(() => { syncThemeColor(); callback() })
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  const syncStorage = (event: StorageEvent) => {
    if (event.key !== 'theme') return
    if (event.newValue === 'light' || event.newValue === 'dark') document.documentElement.setAttribute('data-theme', event.newValue)
    else document.documentElement.removeAttribute('data-theme')
  }
  window.addEventListener('storage', syncStorage)
  return () => { observer.disconnect(); window.removeEventListener('storage', syncStorage) }
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, readTheme, () => 'system')
  function change(next: Theme) {
    if (next === 'system') document.documentElement.removeAttribute('data-theme')
    else document.documentElement.setAttribute('data-theme', next)
    try {
      if (next === 'system') localStorage.removeItem('theme')
      else localStorage.setItem('theme', next)
    } catch {}
  }
  return (
    <div role="group" aria-label="Tema dell’app" className={SEGMENTED_TRACK}>
      {options.map(({ value, label, icon: Icon }) => (
        <button key={value} type="button" aria-pressed={theme === value} onClick={() => change(value)} className={`${segmentClass(theme === value)} gap-1.5`}>
          <Icon className="size-4 shrink-0" aria-hidden />{label}
        </button>
      ))}
    </div>
  )
}
