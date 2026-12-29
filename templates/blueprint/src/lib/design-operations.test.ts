import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { readDesignOperations, scenariosIn } from './design-operations'

describe('scenariosIn', () => {
  it('reads the scenarios the mock lists when it refuses one', () => {
    expect(
      scenariosIn({
        code: 'contract.unknown_scenario',
        message: 'Scenarios of auth.signIn: default, invalid_credentials',
      }),
    ).toEqual([
      'default',
      'invalid_credentials',
    ])
  })

  it('has none for an operation the mock does not know', () => {
    expect(
      scenariosIn({
        code: 'contract.unknown_operation',
        message: 'Send { operationId, scenario }: auth.old is not an operation',
      }),
    ).toEqual([])
  })
})

describe('readDesignOperations', () => {
  it('lists every operation of the audience the mock serves, called or not', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'design-operations-'))
    mkdirSync(join(directory, 'public/openapi'), {
      recursive: true,
    })
    writeFileSync(
      join(directory, 'public/openapi/auth.json'),
      JSON.stringify({
        paths: {
          '/api/v1/auth/old': {
            get: {
              operationId: 'old',
            },
          },
          '/api/v1/auth/session:sign-in': {
            post: {
              operationId: 'signIn',
              summary: 'Sign In',
              tags: [
                'Session',
              ],
            },
          },
        },
      }),
    )

    const operations = await readDesignOperations(
      'auth',
      (operationId) =>
        Promise.resolve(
          operationId === 'auth.signIn'
            ? [
                'default',
                'invalid_credentials',
              ]
            : [],
        ),
      directory,
    )

    expect(operations).toEqual([
      {
        method: 'POST',
        operationId: 'auth.signIn',
        path: '/api/v1/auth/session:sign-in',
        scenarios: [
          'default',
          'invalid_credentials',
        ],
        subject: 'Session',
        summary: 'Sign In',
      },
    ])
  })
})
