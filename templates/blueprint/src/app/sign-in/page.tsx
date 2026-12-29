import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import { CodeInput } from '@/app/sign-in/code-input'
import { Brand } from '@/components/brand'
import { ThemeToggle } from '@/components/theme-toggle'
import { isDesignEnabled } from '@/lib/design'
import { BOARD_LINK, BRAND_LINK, DESIGN_LINK, DOCS_TABS } from '@/lib/docs-tabs'
import { PROJECT_NAME } from '@/lib/project'
import {
  isValidSessionToken,
  SESSION_COOKIE_NAME,
  safeNextPath,
} from '@/lib/session'

export const metadata: Metadata = {
  description: `Digite o código de acesso para ler a documentação de ${PROJECT_NAME}.`,
  title: 'Entrar',
}

type SignInPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const params = await searchParams
  const next = safeNextPath(params.next)
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value

  const signedIn = await isValidSessionToken(token)

  if (signedIn) {
    redirect(next)
  }

  // O que há atrás do login; o Design só na máquina de quem desenvolve.
  const designEnabled = isDesignEnabled()
  const sections = [
    ...DOCS_TABS.filter(({ key }) => key !== 'overview'),
    BOARD_LINK,
    BRAND_LINK,
    ...(designEnabled
      ? [
          DESIGN_LINK,
        ]
      : []),
  ]

  return (
    <main className="blueprint-sign-in">
      <div className="blueprint-sign-in__theme">
        <ThemeToggle />
      </div>
      <section className="blueprint-sign-in__card">
        <header className="blueprint-sign-in__header">
          <h1 className="blueprint-sign-in__logo">
            <Brand size="lg" />
          </h1>
          <p>Produto e trabalho, num lugar só.</p>
        </header>

        <ul className="blueprint-sign-in__grid">
          {sections.map(({ key, title, description, Icon }) => (
            <li key={key}>
              <span className="blueprint-sign-in__grid-title">
                <Icon
                  aria-hidden
                  size={14}
                  strokeWidth={2}
                />
                {title}
              </span>
              <span className="blueprint-sign-in__grid-description">
                {description}
              </span>
            </li>
          ))}
        </ul>

        <div className="blueprint-sign-in__footer">
          <p className="blueprint-sign-in__label">
            Digite o código de acesso para continuar
          </p>
          <CodeInput next={next} />
        </div>
      </section>
    </main>
  )
}
