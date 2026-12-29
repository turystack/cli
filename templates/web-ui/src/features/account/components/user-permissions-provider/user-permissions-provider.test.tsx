import { screen } from '@testing-library/react'
import { renderWithProviders } from '@turystack/react-testing'
import { Protected } from '@turystack/react-ui'
import { describe, expect, it } from 'vitest'

import { UserPermissionsProvider } from '@/features/account/components/user-permissions-provider/user-permissions-provider.js'
import type { UserPermissionsProviderProps } from '@/features/account/components/user-permissions-provider/user-permissions-provider.types.js'

function mount(
  provider: Omit<UserPermissionsProviderProps, 'children'>,
) {
  renderWithProviders(
    <UserPermissionsProvider {...provider}>
      <Protected
        fallback="denied"
        permissionIds={[
          '__ROLE_APP__:member.read',
        ]}
      >
        allowed
      </Protected>
    </UserPermissionsProvider>,
  )
}

describe('UserPermissionsProvider', () => {
  it('lets through what the profile holds', () => {
    mount({
      permissions: [
        '__ROLE_APP__:member.read',
      ],
    })

    expect(screen.getByText('allowed')).toBeDefined()
  })

  it('denies what the profile does not hold, once it is read', () => {
    mount({
      permissions: [],
    })

    expect(screen.getByText('denied')).toBeDefined()
  })

  it('denies nothing while the profile is on its way', () => {
    mount({
      loading: true,
      permissions: [],
    })

    expect(screen.queryByText('denied')).toBeNull()
  })
})
