'use client'

import { useTheme } from 'next-themes'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'

const rendered = new Map<string, string>()

type MermaidProps = {
  chart: string
  wide?: boolean
}

/**
 * A cor de um token em `rgb()`: o Mermaid só entende hex, rgb e hsl, e o
 * tema usa `oklch` (que o navegador devolve como `lab`). O elemento de prova
 * resolve `var()` e `color-mix`; o canvas converte para sRGB.
 */
function rgbOf(
  name: string,
  probe: HTMLElement,
  pixel: CanvasRenderingContext2D,
) {
  probe.style.color = `var(${name})`
  pixel.clearRect(0, 0, 1, 1)
  pixel.fillStyle = getComputedStyle(probe).color
  pixel.fillRect(0, 0, 1, 1)
  const [red, green, blue, alpha] = pixel.getImageData(0, 0, 1, 1).data

  return `rgba(${red}, ${green}, ${blue}, ${Math.round(((alpha ?? 255) / 255) * 100) / 100})`
}

function diagramTheme(dark: boolean) {
  const style = getComputedStyle(document.documentElement)
  const probe = document.createElement('span')
  document.body.append(probe)
  const pixel = document.createElement('canvas').getContext('2d', {
    willReadFrequently: true,
  })
  const read = (name: string) => {
    const fontToken = name.startsWith('--font')

    if (fontToken || !pixel) {
      return style.getPropertyValue(name).trim()
    }

    return rgbOf(name, probe, pixel)
  }
  const surface = read('--diagram-surface')
  const header = read('--diagram-header')
  const text = read('--diagram-text')
  const line = read('--diagram-line')
  const accent = read('--diagram-accent')
  const theme = {
    actorBkg: surface,
    actorBorder: line,
    actorTextColor: text,
    attributeBackgroundColorEven: surface,
    attributeBackgroundColorOdd: read('--diagram-surface-alt'),
    background: read('--diagram-background'),
    clusterBkg: surface,
    darkMode: dark,
    edgeLabelBackground: read('--diagram-background'),
    fontFamily: read('--font-sans'),
    fontSize: '14px',
    innerEndBackground: accent,
    labelBoxBkgColor: surface,
    lineColor: line,
    mainBkg: header,
    nodeBorder: line,
    nodeTextColor: text,
    noteBkgColor: read('--diagram-surface-alt'),
    noteTextColor: text,
    primaryBorderColor: line,
    primaryColor: header,
    primaryTextColor: text,
    rowEven: read('--diagram-surface-alt'),
    rowOdd: surface,
    secondaryColor: surface,
    signalColor: text,
    signalTextColor: text,
    specialStateColor: accent,
    stateBkg: header,
    stateLabelColor: text,
    tertiaryColor: surface,
    textColor: text,
    transitionColor: line,
    transitionLabelColor: text,
  }
  probe.remove()

  return theme
}

export function Mermaid({ chart, wide = false }: MermaidProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const ref = useRef<HTMLDivElement>(null)
  const { resolvedTheme } = useTheme()
  const [error, setError] = useState<string | null>(null)
  const cacheKey = `${resolvedTheme}:${wide}:${chart}`

  useLayoutEffect(() => {
    const svg = rendered.get(cacheKey)
    if (svg && ref.current) {
      ref.current.innerHTML = svg
    }
  }, [
    cacheKey,
  ])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const mermaid = (await import('mermaid')).default
      mermaid.initialize({
        er: {
          useMaxWidth: !wide,
        },
        flowchart: {
          htmlLabels: true,
          useMaxWidth: !wide,
        },
        look: 'classic',
        securityLevel: 'strict',
        startOnLoad: false,
        theme: 'base',
        themeVariables: diagramTheme(resolvedTheme === 'dark'),
      })
      try {
        const { svg } = await mermaid.render(`mermaid-${id}`, chart)
        rendered.set(cacheKey, svg)
        if (!cancelled && ref.current) {
          ref.current.innerHTML = svg
          setError(null)
        }
      } catch (renderError) {
        if (!cancelled) {
          setError(
            renderError instanceof Error
              ? renderError.message
              : String(renderError),
          )
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [
    cacheKey,
    chart,
    id,
    resolvedTheme,
    wide,
  ])

  if (error) {
    return (
      <pre className="docs-mermaid__error">{`Erro no diagrama: ${error}`}</pre>
    )
  }

  return (
    <div
      className="docs-mermaid"
      data-wide={wide || undefined}
      ref={ref}
    />
  )
}
