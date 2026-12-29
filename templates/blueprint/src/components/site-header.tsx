import { HeaderLogo } from '@/components/header-logo'
import { SignOutButton } from '@/components/sign-out-button'
import { ThemeToggle } from '@/components/theme-toggle'

/**
 * O cabeçalho das páginas fora do docs: a marca (só dentro das páginas,
 * levando à entrada) e as ações (tema e sair). Sem divisória; na entrada a
 * marca some, porque a própria página já mostra o projeto.
 */
export function SiteHeader() {
  return (
    <header className="blueprint-site__header">
      <div className="blueprint-site__bar">
        <HeaderLogo />
        <div className="blueprint-site__actions">
          <ThemeToggle />
          <SignOutButton />
        </div>
      </div>
    </header>
  )
}
