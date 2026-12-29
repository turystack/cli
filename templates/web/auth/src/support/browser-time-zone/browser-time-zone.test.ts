import { describe, expect, it, vi } from 'vitest'

import { browserTimeZone } from './browser-time-zone'

function zone(timeZone: string) {
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
    ...new Intl.DateTimeFormat().resolvedOptions(),
    timeZone,
  })
}

describe('browserTimeZone', () => {
  it('answers the zone the browser runs in', () => {
    zone('America/Sao_Paulo')

    expect(browserTimeZone()).toBe('America/Sao_Paulo')
  })

  it.each([
    'Etc/Unknown',
    '',
  ])('answers nothing when the browser reports %j', (timeZone) => {
    zone(timeZone)

    expect(browserTimeZone()).toBeUndefined()
  })
})
