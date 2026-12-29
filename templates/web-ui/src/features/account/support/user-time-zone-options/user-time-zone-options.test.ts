import { describe, expect, it } from 'vitest'
import { apiFailure } from '@turystack/react-testing'

import {
  listedTimeZoneSpelling,
  refusesTheTimeZone,
  userTimeZoneOptions,
} from '@/features/account/support/user-time-zone-options/user-time-zone-options.js'

describe('userTimeZoneOptions', () => {
  it('offers UTC and the zones the runtime knows, in order', () => {
    const values = userTimeZoneOptions('UTC').map((option) => option.value)

    expect(values).toContain('UTC')
    expect(values).toContain('America/Sao_Paulo')
    expect(values).toEqual([
      ...values,
    ].sort())
  })

  it('keeps a zone the runtime does not list selectable', () => {
    expect(
      userTimeZoneOptions('Legacy/Alias_Zone').map((option) => option.value),
    ).toContain('Legacy/Alias_Zone')
  })

  it.each([
    'america/sao_paulo',
    'UTC',
    'utc',
  ])('lists each zone once when the profile holds %s', (current) => {
    const values = userTimeZoneOptions(current).map((option) =>
      option.value.toLowerCase(),
    )

    expect(values.length).toBe(new Set(values).size)
  })

  it('reads a zone with spaces where the name has underscores', () => {
    expect(
      userTimeZoneOptions().find(
        (option) => option.value === 'America/Sao_Paulo',
      )?.label,
    ).toBe('America/Sao Paulo')
  })
})

describe('listedTimeZoneSpelling', () => {
  it('answers the listed spelling of a zone, or the zone as held', () => {
    expect(listedTimeZoneSpelling('america/sao_paulo')).toBe(
      'America/Sao_Paulo',
    )
    expect(listedTimeZoneSpelling('Legacy/Alias_Zone')).toBe(
      'Legacy/Alias_Zone',
    )
    expect(listedTimeZoneSpelling(undefined)).toBeNull()
  })
})

describe('refusesTheTimeZone', () => {
  it('reads the field code the API refused the zone with', () => {
    expect(
      refusesTheTimeZone(
        apiFailure(400, 'validation.invalid_payload', 'Invalid payload', {
          errors: [
            {
              code: 'invalid_time_zone',
              path: 'time_zone',
            },
          ],
        }),
      ),
    ).toBe(true)
  })

  it.each([
    apiFailure(400, 'validation.invalid_payload', 'Invalid payload', {
      errors: [
        {
          code: 'too_long',
          path: 'name',
        },
      ],
    }),
    apiFailure(400, 'validation.invalid_payload', 'Invalid payload'),
    new Error('network'),
  ])('answers false for any other refusal (%#)', (error) => {
    expect(refusesTheTimeZone(error)).toBe(false)
  })
})
