import { describe, expect, it, vi } from 'vitest'

import { apiFailure } from '@turystack/react-testing'

import { answeringFetch, answerWith } from './api-answers.js'

type Options = {
  headers?: Record<string, string>
}

const ADDRESS = 'http://localhost/roles'

function send(_params: unknown, options?: Options) {
  return answeringFetch(ADDRESS, options)
}

function readOperation() {
  return {
    fetch: send,
    query: vi.fn(),
  }
}

describe('answerWith', () => {
  it('answers with what the mock says, and hands it the params', async () => {
    const operation = readOperation()
    const read = vi.fn().mockResolvedValue({
      name: 'Owner',
    })

    answerWith(operation, read)

    const response = await operation.fetch({
      role_id: 'rol_1',
    })

    expect(await response.json()).toEqual({
      name: 'Owner',
    })
    expect(read).toHaveBeenCalledWith({
      role_id: 'rol_1',
    })
  })

  it('answers a write that says nothing with an empty 204', async () => {
    const operation = {
      fetch: send,
    }

    answerWith(operation, vi.fn())

    expect((await operation.fetch({})).status).toBe(204)
  })

  it('answers a refusal with its status and body', async () => {
    const operation = readOperation()

    const read = vi
      .fn()
      .mockRejectedValue(apiFailure(403, 'access.forbidden', 'No'))

    answerWith(operation, read)

    const response = await operation.fetch({})

    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({
      code: 'access.forbidden',
    })
    expect(read).toHaveBeenCalledTimes(1)
  })

  it('leaves a read the spec did not answer without the API', async () => {
    const operation = readOperation()

    answerWith(operation, vi.fn())

    await expect(operation.fetch({})).rejects.toThrow(TypeError)
  })

  it('keeps one door per operation: the last answer is the one given', async () => {
    const operation = readOperation()

    answerWith(operation, () => 1)
    answerWith(operation, () => 2)

    expect(await (await operation.fetch({})).json()).toBe(2)
  })
})

describe('answeringFetch', () => {
  it('answers nothing it was not asked to', async () => {
    await expect(answeringFetch(ADDRESS)).rejects.toThrow(TypeError)
  })
})
