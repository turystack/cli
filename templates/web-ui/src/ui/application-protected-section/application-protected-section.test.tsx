import { screen } from '@testing-library/react'
import { renderWithProviders } from '@turystack/react-testing'
import { type PermissionId, ProtectedProvider } from '@turystack/react-ui'
import { useEffect } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { messages } from '@/support/test/messages.js'
import { ApplicationProtectedSection } from '@/ui/application-protected-section/application-protected-section.js'

const READ = '__ROLE_APP__:member.read'

const request = vi.fn()

function Members() {
  useEffect(() => {
    request()
  }, [])

  return 'Ana Ribeiro'
}

function mount(permissions: PermissionId[], loading = false) {
  return renderWithProviders(
    <ProtectedProvider
      loading={loading}
      permissions={permissions}
    >
      <ApplicationProtectedSection
        permissionIds={[
          READ,
        ]}
      >
        <Members />
      </ApplicationProtectedSection>
    </ProtectedProvider>,
  )
}

beforeEach(() => {
  request.mockReset()
})

describe('ApplicationProtectedSection', () => {
  it('reads and shows the section to who holds its permission', () => {
    mount([
      READ,
    ])

    expect(screen.getByText('Ana Ribeiro')).toBeDefined()
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('says why in its place, and sends no request, without the permission @denial-visible', () => {
    mount([])

    expect(
      screen.getByText(
        messages.iam.permissions.denied.replace(
          '{permission}',
          messages.iam.shippedPermissions.__ROLE_APP__.member.read.title,
        ),
      ),
    ).toBeDefined()
    expect(request).not.toHaveBeenCalled()
  })

  it('waits, and sends no request, while the permissions are on their way', () => {
    mount([], true)

    expect(screen.getByTestId('loaded-pending')).toBeDefined()
    expect(screen.queryByTestId('unavailable')).toBeNull()
    expect(request).not.toHaveBeenCalled()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount([])

    expect(await axe(container)).toHaveNoViolations()
  })
})
