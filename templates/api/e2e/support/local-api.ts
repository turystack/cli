import 'reflect-metadata'

import type { AddressInfo } from 'node:net'
import { env as processEnvironment } from 'node:process'

import { Server } from '@turystack/nestjs-server'
import { audiencesOf } from '@turystack/nestjs-server/contract'
// turystack:if localized_content

import { CONTENT_LOCALES } from '__SCOPE__/database'
// turystack:end

import { AppModule } from '@/app.module.js'
import { contract } from '@/contract/contract.js'

const SITE_VARIABLE = /^(?:AUTH_APP_URL|[A-Z][A-Z0-9_]*_ORIGIN)$/u

function siteOrigins(): string[] {
  return Object.entries(processEnvironment).flatMap(([name, value]) => {
    const isSite = SITE_VARIABLE.test(name)

    return isSite && value
      ? [
          value,
        ]
      : []
  })
}

/**
 * This app, published the way `main.ts` publishes it — every audience of
 * the contract with its OpenAPI, the sites' origins allowed — listening on
 * the port asked for.
 */
export async function startLocalApi(ports: {
  port: number
}): Promise<{
  apiUrl: string
  close: () => Promise<void>
}> {
  const app = await Server.create(AppModule, {
    cors: {
      origins: siteOrigins(),
    },
    description: 'e2e',
// turystack:if localized_content
    locales: CONTENT_LOCALES,
// turystack:end
    port: ports.port,
    projects: audiencesOf(contract).map((audience) => ({
      name: audience,
      prefix: audience,
      title: audience,
    })),
    title: 'e2e',
  })
  const { port } = app.getHttpServer().address() as AddressInfo

  return {
    apiUrl: `http://127.0.0.1:${port}`,
    async close() {
      await app.close()
    },
  }
}
