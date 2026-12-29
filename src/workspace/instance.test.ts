import { createServer } from 'node:net'

import { describe, expect, it } from 'vitest'

import {
  INSTANCE_MAX,
  INSTANCE_MIN,
  pickInstance,
  portIsFree,
} from './instance.js'

describe('pickInstance', () => {
  it('draws five digits inside the range', async () => {
    const low = await pickInstance(
      () => 0,
      () => Promise.resolve(true),
    )
    const high = await pickInstance(
      () => 0.999_999,
      () => Promise.resolve(true),
    )

    expect(low).toBe(INSTANCE_MIN)
    expect(high).toBe(INSTANCE_MAX)
    expect(String(low)).toHaveLength(5)
  })

  it('skips a port something already listens on', async () => {
    const draws = [
      0,
      0.5,
    ]
    const picked = await pickInstance(
      () => draws.shift() ?? 0.5,
      (port) => Promise.resolve(port !== INSTANCE_MIN),
    )

    expect(picked).not.toBe(INSTANCE_MIN)
  })

  it('says so when no port is free', async () => {
    await expect(
      pickInstance(
        () => 0.5,
        () => Promise.resolve(false),
      ),
    ).rejects.toThrow(/No free port/u)
  })
})

describe('portIsFree', () => {
  it('answers false for a port in use, true once it is released', async () => {
    const server = createServer()
    await new Promise<void>((resolve) =>
      server.listen(0, '0.0.0.0', () => resolve()),
    )
    const address = server.address()
    const port = typeof address === 'object' && address ? address.port : 0

    expect(await portIsFree(port)).toBe(false)

    await new Promise<void>((resolve) => server.close(() => resolve()))

    expect(await portIsFree(port)).toBe(true)
  })
})
