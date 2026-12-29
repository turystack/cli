import { describe, expect, it } from 'vitest'

import { marketOf } from './market.js'

describe('marketOf', () => {
  it.each([
    [
      'BR',
      'brl',
      'America/Sao_Paulo',
    ],
    [
      'US',
      'usd',
      'America/New_York',
    ],
    [
      'PT',
      'eur',
      'Europe/Lisbon',
    ],
    [
      'FR',
      'eur',
      'Europe/Paris',
    ],
    // react-ui formats no peso.
    [
      'AR',
      'usd',
      'America/Argentina/Buenos_Aires',
    ],
    [
      'DE',
      'eur',
      'Europe/Berlin',
    ],
  ])('reads %s in %s, at %s', (country, currency, timeZone) => {
    expect(marketOf(country)).toEqual({
      country,
      currency,
      timeZone,
    })
  })

  it('writes a zone the generated API accepts for every country code', () => {
    const letters = [
      ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    ]

    for (const country of letters.flatMap((first) =>
      letters.map((second) => `${first}${second}`),
    )) {
      const { timeZone } = marketOf(country)

      expect(
        () =>
          new Intl.DateTimeFormat('en', {
            timeZone,
          }),
      ).not.toThrow()
    }
  })

  it('leaves a code that is no country in UTC', () => {
    expect(marketOf('ZZ').timeZone).toBe('UTC')
  })
})
