'use client'

import { useEffect, useRef, useState } from 'react'

/** Espera a pessoa parar de digitar antes de conferir o código. */
const DEBOUNCE_MILLISECONDS = 450

type CodeInputProps = {
  /** Caminho interno para onde ir depois de entrar (já validado no servidor). */
  next: string
}

/**
 * Campo único da entrada: confere o código a cada pausa na digitação e entra
 * sozinho quando ele está certo. Código errado só pinta a borda; nenhum texto
 * diz o que houve.
 */
export function CodeInput({ next }: CodeInputProps) {
  const [value, setValue] = useState('')
  const [invalid, setInvalid] = useState(false)
  const pending = useRef<AbortController | null>(null)
  const input = useRef<HTMLInputElement>(null)

  // O código é a única coisa da tela: quem abre a página já pode digitar.
  useEffect(() => {
    input.current?.focus()
  }, [])

  useEffect(() => {
    if (value === '') {
      return
    }
    const timer = setTimeout(async () => {
      pending.current?.abort()
      const controller = new AbortController()
      pending.current = controller
      try {
        const response = await fetch('/api/auth/sign-in', {
          body: JSON.stringify({
            password: value,
          }),
          headers: {
            'content-type': 'application/json',
          },
          method: 'POST',
          signal: controller.signal,
        })
        if (response.ok) {
          window.location.assign(next)
          return
        }
        setInvalid(true)
      } catch (error) {
        if ((error as Error).name !== 'AbortError') {
          setInvalid(true)
        }
      }
    }, DEBOUNCE_MILLISECONDS)
    return () => clearTimeout(timer)
  }, [
    value,
    next,
  ])

  return (
    <input
      aria-invalid={invalid || undefined}
      aria-label="Código de acesso"
      autoCapitalize="off"
      autoComplete="current-password"
      autoCorrect="off"
      className="blueprint-code-input"
      onChange={(event) => {
        pending.current?.abort()
        setInvalid(false)
        setValue(event.target.value)
      }}
      ref={input}
      spellCheck={false}
      type="password"
      value={value}
    />
  )
}
