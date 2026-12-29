'use client'

import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useEffect, useState } from 'react'

const THEME_OPTIONS = [
  {
    Icon: Sun,
    label: 'Tema claro',
    value: 'light',
  },
  {
    Icon: Moon,
    label: 'Tema escuro',
    value: 'dark',
  },
  {
    Icon: Monitor,
    label: 'Tema do sistema',
    value: 'system',
  },
] as const

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  return (
    <fieldset
      aria-label="Tema"
      className="blueprint-theme-toggle"
    >
      {THEME_OPTIONS.map(({ value, label, Icon }) => {
        const selected = mounted && theme === value
        return (
          <button
            aria-label={label}
            aria-pressed={selected}
            className="blueprint-theme-toggle__option"
            data-selected={selected || undefined}
            key={value}
            onClick={() => setTheme(value)}
            title={label}
            type="button"
          >
            <Icon
              aria-hidden
              size={14}
              strokeWidth={2}
            />
          </button>
        )
      })}
    </fieldset>
  )
}
