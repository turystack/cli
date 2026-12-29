import { beforeEach, describe, expect, it, vi } from 'vitest'

import { idempotentFetch } from '@/client/idempotent-fetch/idempotent-fetch.client.js'

const ROLES = 'http://localhost:3000/api/v1/__ROLE_APP__/roles'

const network = vi.fn<typeof fetch>()

function keysSent() {
  return network.mock.calls.map(([, init]) =>
    new Headers(init?.headers).get('idempotency-key'),
  )
}

function createRole(name: string) {
  return idempotentFetch(ROLES, {
    body: JSON.stringify({
      name,
    }),
    headers: {
      'content-type': 'application/json',
    },
    method: 'POST',
  })
}

describe('idempotentFetch', () => {
  beforeEach(() => {
    network.mockReset()
    network.mockImplementation(async () => new Response('{}'))
    vi.stubGlobal('fetch', network)
  })

  it('sends a key with a POST, beside its own headers', async () => {
    await createRole('Finance')

    const headers = new Headers(network.mock.calls[0]?.[1]?.headers)

    expect(headers.get('content-type')).toBe('application/json')
    expect(headers.get('idempotency-key')).toMatch(/^[0-9a-f-]{36}$/u)
  })

  it('repeats the key of a request that got no answer', async () => {
    network.mockRejectedValueOnce(new TypeError('Failed to fetch'))

    await expect(createRole('Finance')).rejects.toThrow('Failed to fetch')
    await createRole('Finance')

    const [first, repeated] = keysSent()

    expect(repeated).toBe(first)
  })

  it('sends two clicks at once with one key', async () => {
    await Promise.all([
      createRole('Finance'),
      createRole('Finance'),
    ])

    const [first, second] = keysSent()

    expect(second).toBe(first)
  })

  it('takes a new key once the request was answered, and for another body', async () => {
    await createRole('Finance')
    await createRole('Finance')
    await createRole('Support')

    expect(new Set(keysSent()).size).toBe(3)
  })

  it.each([
    'GET',
    'PATCH',
    'DELETE',
  ])('leaves a %s as it is', async (method) => {
    await idempotentFetch(ROLES, {
      method,
    })

    expect(network).toHaveBeenCalledWith(ROLES, {
      method,
    })
  })
})
