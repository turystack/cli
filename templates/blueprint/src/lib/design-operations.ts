import { readFileSync } from 'node:fs'
import { Agent, request } from 'node:http'
import { resolve } from 'node:path'

import type { DesignCatalogueOperation } from './design-page'
import { DESIGN_API_URL } from './project'

const AGENT = new Agent({
  keepAlive: true,
  maxSockets: 32,
})

type OpenApiOperation = {
  operationId?: string
  summary?: string
  tags?: string[]
}

type OpenApiDocument = {
  paths: Record<string, Record<string, OpenApiOperation>>
}

/** O corpo com que o mock recusa um cenário: o código e, na mensagem, os que ele tem. */
export type ScenarioRefusal = {
  code: string
  message: string
}

/**
 * Os cenários de uma operação, lidos da recusa do mock: `Scenarios of
 * console.getProfile: default, denied`. O texto é o que o teste do
 * `nestjs-server` fixa. Uma operação que o mock não conhece não tem nenhum.
 */
export function scenariosIn({ code, message }: ScenarioRefusal): string[] {
  return code === 'contract.unknown_scenario'
    ? message.slice(message.indexOf(': ') + 2).split(', ')
    : []
}

/**
 * Pede a troca sem dizer o cenário: o mock recusa, responde os que existem e
 * não muda nada. O pedido vai ao loopback com o `Host` do app porque o Node não
 * resolve `*.localhost`, que o navegador resolve sozinho.
 */
function askScenarios(operationId: string): Promise<string[]> {
  const { host, port } = new URL(DESIGN_API_URL)

  return new Promise((done, fail) => {
    const asked = request(
      {
        agent: AGENT,
        headers: {
          'content-type': 'application/json',
          host,
        },
        host: '127.0.0.1',
        method: 'POST',
        path: '/__design/scenario',
        port,
      },
      (response) => {
        const chunks: Buffer[] = []

        response.on('data', (chunk: Buffer) => chunks.push(chunk))
        response.on('error', fail)
        response.on('end', () => {
          try {
            done(
              scenariosIn(
                JSON.parse(
                  Buffer.concat(chunks).toString('utf8'),
                ) as ScenarioRefusal,
              ),
            )
          } catch (error) {
            fail(error)
          }
        })
      },
    )

    asked.on('error', fail)
    asked.end(
      JSON.stringify({
        operationId,
      }),
    )
  })
}

/**
 * Toda operação de uma audience, chamada ou não: o OpenAPI diz quais são e a
 * que assunto pertencem, e o mock no ar diz os cenários de cada uma, que o
 * OpenAPI não traz.
 */
export async function readDesignOperations(
  audience: string,
  scenariosOf: (operationId: string) => Promise<string[]> = askScenarios,
  workingDirectory: string = process.cwd(),
): Promise<DesignCatalogueOperation[]> {
  const file = resolve(
    /*turbopackIgnore: true*/ workingDirectory,
    'public/openapi',
    `${audience}.json`,
  )
  const { paths } = JSON.parse(readFileSync(file, 'utf8')) as OpenApiDocument
  const declared = Object.entries(paths).flatMap(([path, methods]) =>
    Object.entries(methods).flatMap(([method, operation]) =>
      operation.operationId
        ? [
            {
              method: method.toUpperCase(),
              operationId: `${audience}.${operation.operationId}`,
              path,
              subject: operation.tags?.[0] ?? audience,
              summary: operation.summary ?? operation.operationId,
            },
          ]
        : [],
    ),
  )
  const operations = await Promise.all(
    declared.map(async (operation) => ({
      ...operation,
      scenarios: await scenariosOf(operation.operationId),
    })),
  )

  return operations.filter(({ scenarios }) => scenarios.length > 0)
}
