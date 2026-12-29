import { waitFor } from '@testing-library/react'
import { renderHookWithProviders } from '@turystack/react-testing'
import { useTimeZone } from 'use-intl'
import { describe, expect, it } from 'vitest'

import { useUserProfileTimeZone } from '@/features/account/hooks/use-user-profile-time-zone/use-user-profile-time-zone.js'

function mount(zone: string | undefined) {
  return renderHookWithProviders(
    ({ zone: next }: { zone: string | undefined }) => {
      useUserProfileTimeZone(next)

      return useTimeZone()
    },
    {
      initialProps: {
        zone,
      },
    },
  )
}

describe('useUserProfileTimeZone', () => {
  it('keeps the browser zone while the profile is on its way', () => {
    const { result } = mount(undefined)

    expect(result.current).toBe(
      Intl.DateTimeFormat().resolvedOptions().timeZone,
    )
  })

  it('shows dates in the zone the profile holds', async () => {
    const { result } = mount('Asia/Tokyo')

    await waitFor(() => {
      expect(result.current).toBe('Asia/Tokyo')
    })
  })

  it('follows a change the person saved', async () => {
    const { rerender, result } = mount('Asia/Tokyo')

    await waitFor(() => {
      expect(result.current).toBe('Asia/Tokyo')
    })

    rerender({
      zone: 'America/Sao_Paulo',
    })

    await waitFor(() => {
      expect(result.current).toBe('America/Sao_Paulo')
    })
  })
})
