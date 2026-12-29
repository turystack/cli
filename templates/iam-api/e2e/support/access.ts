import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { requestAs, type Session } from './harness.js'

const UNAUTHORIZED = '401 access.unauthorized'
const FORBIDDEN = '403 access.forbidden'

const METHODS = [
  'DELETE',
  'GET',
  'PATCH',
  'POST',
  'PUT',
] as const

const REQUESTS_IN_FLIGHT = 8

// A library's own routes read the body before the permission: only a valid one gets to the refusal.
const VALID_BODIES: Record<string, Record<string, unknown>> = {
  signUploadUrl: {
    content_type: 'image/png',
    context: 'user_avatar',
    file_name: 'photo.png',
    size_bytes: 1024,
  },
// turystack:if notice_preference
  updateNotificationPreferences: {
    preferences: [
      {
        category: 'security',
        channel: 'email',
        enabled: true,
      },
    ],
  },
// turystack:end
}

/** Who may call an operation, as the document declares it (`x-access`). */
type Access = 'optional' | 'permission' | 'public' | 'session'

type DescribedOperation = {
  operationId: string
  parameters?: {
    in: string
    name: string
    required?: boolean
    schema?: {
      enum?: string[]
    }
  }[]
  requestBody?: unknown
  'x-access'?: Access
}

type Operation = {
  access: Access
  method: (typeof METHODS)[number]
  operationId: string
  path: string
  query: Record<string, string>
  takesBody: boolean
}

type Bearer = Pick<Session, 'access_token'>

export type Callers = {
  /** A live session of another app: worth no session at all here. */
  other_app: Bearer
  /** A session of this app whose role grants no key. */
  without_keys: Bearer
}

/** Every operation the audience's OpenAPI document publishes: a new route enters by itself. */
function operationsOf(audience: string): Operation[] {
  const { paths } = JSON.parse(
    readFileSync(
      resolve(import.meta.dirname, `../../openapi/${audience}.json`),
      'utf8',
    ),
  ) as {
    paths: Record<string, Record<string, DescribedOperation>>
  }

  return Object.entries(paths).flatMap(([path, described]) =>
    METHODS.flatMap((method) => {
      const operation = described[method.toLowerCase()]

      if (operation === undefined) {
        return []
      }

      const required = (operation.parameters ?? []).filter(
        (parameter) => parameter.in === 'query' && parameter.required === true,
      )

      return [
        {
          // One that declares nothing is held to the most closed.
          access: operation['x-access'] ?? 'permission',
          method,
          operationId: operation.operationId,
          path: path
            .replace(`/api/v1/${audience}/`, '')
            .replace(/\{\w+\}/gu, 'unknown'),
          query: Object.fromEntries(
            required.map((parameter) => [
              parameter.name,
              parameter.schema?.enum?.[0] ?? '',
            ]),
          ),
          takesBody: operation.requestBody !== undefined,
        },
      ]
    }),
  )
}

/** What each operation answers the session, sent an id nobody has and an empty body. */
async function answersTo(
  session: Bearer | undefined,
  audience: string,
  operations: readonly Operation[],
): Promise<[string, string][]> {
  const answers: [string, string][] = []

  for (let start = 0; start < operations.length; start += REQUESTS_IN_FLIGHT) {
    answers.push(
      ...(await Promise.all(
        operations
          .slice(start, start + REQUESTS_IN_FLIGHT)
          .map(async (operation): Promise<[string, string]> => {
            const pending = requestAs(
              session,
              audience,
              operation.method,
              operation.path,
            ).query(operation.query)
            const { body, status } = await (operation.takesBody
              ? pending.send(VALID_BODIES[operation.operationId] ?? {})
              : pending)

            return [
              operation.operationId,
              `${status} ${body?.code ?? ''}`,
            ]
          }),
      )),
    )
  }

  return answers
}

/**
 * Sends every operation of the audience's document with no session, with a
 * session of another app and with one that holds no key, and answers the ones
 * that do not keep the access they declare.
 */
export async function wrongAccess(
  audience: string,
  callers?: Callers,
): Promise<string[]> {
  const operations = operationsOf(audience)
  const withAccess = (...accepted: Access[]) =>
    operations.filter(({ access }) => accepted.includes(access))
  const sweep = async (
    who: string,
    session: Bearer | undefined,
    swept: readonly Operation[],
    expected: string,
  ) =>
    (await answersTo(session, audience, swept))
      .filter(([, answer]) => answer !== expected)
      .map(
        ([operation, answer]) =>
          `${operation}: ${who} should get ${expected}, got ${answer}`,
      )
  const opened = await answersTo(
    undefined,
    audience,
    withAccess('optional', 'public'),
  )
  const wrong = opened
    .filter(([, answer]) => answer === UNAUTHORIZED || answer === FORBIDDEN)
    .map(
      ([operation, answer]) =>
        `${operation}: open to a visitor, who got ${answer}`,
    )

  wrong.push(
    ...(await sweep(
      'a visitor',
      undefined,
      withAccess('permission', 'session'),
      UNAUTHORIZED,
    )),
  )

  if (callers) {
    wrong.push(
      ...(await sweep(
        'a session of another app',
        callers.other_app,
        // A public one ends sessions, and reads none.
        withAccess('optional', 'permission', 'session'),
        UNAUTHORIZED,
      )),
      ...(await sweep(
        'a session with no key',
        callers.without_keys,
        withAccess('permission'),
        FORBIDDEN,
      )),
    )
  }

  return wrong
}
