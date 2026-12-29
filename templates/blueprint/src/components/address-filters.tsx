'use client'

import { ChevronDown, Search } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { type ReactNode, useEffect, useRef, useState } from 'react'

type Changes = Record<string, string | null>

/** `null` tira o parâmetro do endereço. */
function addressWith(changes: Changes): string {
  const params = new URLSearchParams(window.location.search)
  for (const [name, value] of Object.entries(changes)) {
    if (value) {
      params.set(name, value)
    } else {
      params.delete(name)
    }
  }
  const query = params.toString()
  return query ? `?${query}` : window.location.pathname
}

/**
 * Os filtros e o item aberto de uma página, guardados no endereço. `item` é o
 * parâmetro do que o painel mostra: abrir entra no histórico, filtrar não.
 */
export function useAddressFilters<Name extends string>(
  names: readonly Name[],
  item: string,
) {
  const params = useSearchParams()
  const [search, setSearch] = useState(params.get('search') ?? '')
  const [mounted, setMounted] = useState(false)
  const lastOpened = useRef<string | null>(null)
  const openId = params.get(item)
  const filters = Object.fromEntries(
    names.map((name) => [
      name,
      params.get(name) ?? '',
    ]),
  ) as Record<Name, string>

  // O painel é um portal: no servidor não há `document` onde pendurá-lo.
  useEffect(() => {
    setMounted(true)
  }, [])

  // O endereço muda por fora também: Voltar e Avançar do navegador.
  useEffect(() => {
    const onPopState = () => {
      setSearch(new URLSearchParams(window.location.search).get('search') ?? '')
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  // Quem chegou pelo endereço, ou trocou de item no painel, volta à linha dele.
  useEffect(() => {
    if (!openId && lastOpened.current) {
      document.getElementById(lastOpened.current)?.focus()
    }
    lastOpened.current = openId
  }, [
    openId,
  ])

  const filter = (changes: Changes) => {
    window.history.replaceState(null, '', addressWith(changes))
  }

  return {
    clear: () => {
      setSearch('')
      filter({
        ...Object.fromEntries(
          names.map((name) => [
            name,
            null,
          ]),
        ),
        search: null,
      })
    },
    filter,
    filtering:
      search.trim() !== '' || names.some((name) => filters[name] !== ''),
    filters: {
      ...filters,
      search,
    },
    mounted,
    open: (id: string | null) => {
      window.history.pushState(
        null,
        '',
        addressWith({
          [item]: id,
        }),
      )
    },
    openId,
    params,
    searchFor: (text: string) => {
      setSearch(text)
      filter({
        search: text,
      })
    },
  }
}

export function SearchField({
  onChange,
  value,
}: {
  onChange: (value: string) => void
  value: string
}) {
  return (
    <span className="docs-board__search">
      <Search
        aria-hidden
        size={14}
        strokeWidth={2}
      />
      <input
        aria-label="Search"
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search"
        type="search"
        value={value}
      />
    </span>
  )
}

export function Select({
  children,
  label,
  onChange,
  value,
}: {
  children: ReactNode
  label: string
  onChange: (value: string) => void
  value: string
}) {
  return (
    <span className="docs-board__select">
      <select
        aria-label={label}
        data-active={value ? '' : undefined}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        <option value="">{label}</option>
        {children}
      </select>
      <ChevronDown
        aria-hidden
        size={14}
        strokeWidth={2}
      />
    </span>
  )
}
