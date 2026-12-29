import Image from 'next/image'
import type { ReactNode } from 'react'

import { PageToolbar } from '@/components/page-toolbar'
import { BRAND, BRAND_LOGO, BRAND_MARK } from '@/lib/brand'
import { PROJECT_NAME } from '@/lib/project'

const MARK_SIZES = [
  96,
  48,
  32,
  16,
]

const THEME_COLORS = [
  'background',
  'foreground',
  'card',
  'primary',
  'secondary',
  'muted',
  'accent',
  'border',
  'success',
  'warning',
  'destructive',
  'info',
]

const FACES = [
  {
    name: 'Texto',
    token: '--font-sans',
  },
  {
    name: 'Títulos',
    token: '--font-heading',
  },
  {
    name: 'Código',
    token: '--font-mono',
  },
]

const RADII = [
  0.6,
  0.8,
  1,
  1.4,
]

const ELEVATIONS = [
  'xs',
  'sm',
  'md',
  'lg',
]

const BUTTONS = [
  'primary',
  'secondary',
  'destructive',
]

function Section({
  children,
  description,
  title,
}: {
  children: ReactNode
  description: ReactNode
  title: string
}) {
  return (
    <section className="brand-section">
      <header className="brand-section__header">
        <h2 className="brand-section__title">{title}</h2>
        <p className="brand-section__description">{description}</p>
      </header>
      {children}
    </section>
  )
}

function Swatch({
  color,
  name,
  value,
}: {
  color: string
  name: string
  value: string
}) {
  return (
    <figure>
      <span
        className="brand-swatch__chip"
        style={{
          background: color,
        }}
      />
      <figcaption>
        <strong>{name}</strong>
        <code>{value}</code>
      </figcaption>
    </figure>
  )
}

/** Tudo aqui é lido de `packages/brand` e de `packages/theme`: a página acompanha a marca sozinha. */
export function BrandSystem() {
  return (
    <>
      <PageToolbar title="Brand" />
      <div className="blueprint-screen__body">
        <div className="brand-page">
          <Section
            description={
              <>
                O símbolo e o logo de {PROJECT_NAME}, em{' '}
                <code>packages/brand/public</code>.
              </>
            }
            title="Logo"
          >
            <div className="brand-grid brand-grid--wide">
              <div
                className="brand-surface"
                style={{
                  background: BRAND.colors.card,
                }}
              >
                <Image
                  alt={`Logo de ${PROJECT_NAME}`}
                  height={64}
                  src={BRAND_LOGO}
                  unoptimized
                  width={220}
                />
              </div>
              <div
                className="brand-surface"
                style={{
                  background: BRAND.colors.background,
                }}
              >
                {MARK_SIZES.map((size) => (
                  <Image
                    alt={`Símbolo a ${size}px`}
                    height={size}
                    key={size}
                    src={BRAND_MARK}
                    unoptimized
                    width={size}
                  />
                ))}
              </div>
            </div>
          </Section>

          <Section
            description={
              <>
                As cores de <code>packages/brand/src/brand.json</code>, as
                mesmas dos e-mails.
              </>
            }
            title="Cores da marca"
          >
            <div className="brand-grid">
              {Object.entries(BRAND.colors).map(([name, color]) => (
                <Swatch
                  color={color}
                  key={name}
                  name={name}
                  value={color}
                />
              ))}
            </div>
          </Section>

          <Section
            description={
              <>
                Os tokens de <code>packages/theme</code>, os mesmos dos apps.
                Acompanham o tema claro e o escuro.
              </>
            }
            title="Cores do tema"
          >
            <div className="brand-grid">
              {THEME_COLORS.map((name) => (
                <Swatch
                  color={`var(--${name})`}
                  key={name}
                  name={name}
                  value={`--${name}`}
                />
              ))}
            </div>
          </Section>

          <Section
            description="As faces que os apps usam."
            title="Tipografia"
          >
            <div className="brand-grid brand-grid--wide">
              {FACES.map(({ name, token }) => (
                <figure
                  className="brand-type"
                  key={token}
                >
                  <span
                    className="brand-type__sample"
                    style={{
                      fontFamily: `var(${token})`,
                    }}
                  >
                    {PROJECT_NAME} 123
                  </span>
                  <figcaption>
                    <strong>{name}</strong>
                    <code>{token}</code>
                  </figcaption>
                </figure>
              ))}
            </div>
          </Section>

          <Section
            description="Os cantos partem de um raio só; a sombra separa o que flutua."
            title="Raio e elevação"
          >
            <div className="brand-grid">
              {RADII.map((factor) => (
                <figure key={factor}>
                  <span
                    className="brand-box"
                    style={{
                      borderRadius: `calc(var(--radius) * ${factor})`,
                    }}
                  />
                  <figcaption>
                    <code>--radius × {factor}</code>
                  </figcaption>
                </figure>
              ))}
              {ELEVATIONS.map((name) => (
                <figure key={name}>
                  <span
                    className="brand-box"
                    style={{
                      borderRadius: 'var(--radius)',
                      boxShadow: `var(--elevation-${name})`,
                    }}
                  />
                  <figcaption>
                    <code>--elevation-{name}</code>
                  </figcaption>
                </figure>
              ))}
            </div>
          </Section>

          <Section
            description="Cada cor de ação com o texto que vai sobre ela."
            title="Contraste"
          >
            <div className="brand-buttons">
              {BUTTONS.map((name) => (
                <span
                  className="brand-button"
                  key={name}
                  style={{
                    background: `var(--${name})`,
                    color: `var(--${name}-foreground)`,
                  }}
                >
                  {name}
                </span>
              ))}
            </div>
          </Section>
        </div>
      </div>
    </>
  )
}
