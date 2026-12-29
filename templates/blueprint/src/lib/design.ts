import { readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { AUTH_APP, type DesignApp, type DesignSession } from './design-page'
import { PROJECT_SLUG } from './project'

export type { DesignApp, DesignSession } from './design-page'

const DEFAULT_APP = 'console'

const AUTH_ENTRY = '/?transaction_id=design'

export function isDesignEnabled(): boolean {
  return process.env.NODE_ENV === 'development'
}

function hasViteConfig(directory: string): boolean {
  return readdirSync(directory).some((file) => file.startsWith('vite.config.'))
}

/**
 * Lê os apps do disco a cada pedido: toda pasta de `apps/` (vizinha do
 * blueprint, na raiz) com um `vite.config.*`. Assim uma audience nova aparece
 * sem ninguém mexer aqui.
 */
export function listDesignApps(
  workingDirectory: string = process.cwd(),
): DesignApp[] {
  const apps = resolve(/*turbopackIgnore: true*/ workingDirectory, '../apps')

  return readdirSync(apps, {
    withFileTypes: true,
  })
    .filter((entry) => {
      const isDirectory = entry.isDirectory()
      if (!isDirectory) {
        return false
      }
      return hasViteConfig(join(apps, entry.name))
    })
    .map(({ name }) => ({
      name,
      url: `http://${name}.${PROJECT_SLUG}.localhost:1356${name === AUTH_APP ? AUTH_ENTRY : '/'}`,
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** O app do `?app=`; se ele não existir, o `console`; sem `console`, o primeiro. */
export function pickDesignApp(
  apps: DesignApp[],
  wanted?: string | string[],
): DesignApp | undefined {
  return (
    apps.find(({ name }) => name === wanted) ??
    apps.find(({ name }) => name === DEFAULT_APP) ??
    apps[0]
  )
}

/** A sessão pedida no endereço: `?session=flow`; qualquer outra coisa é a simulada. */
export function pickDesignSession(wanted?: string | string[]): DesignSession {
  return wanted === 'flow' ? 'flow' : 'mocked'
}
