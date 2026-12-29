import { renderHookWithProviders, renderWithProviders } from '@turystack/react-testing'
import { ProtectedProvider, type ProtectedState } from '@turystack/react-ui'
import { describe, expect, it } from 'vitest'

import { usePermissionReason } from '@/hooks/use-permission-reason/use-permission-reason.js'
import { messages } from '@/support/test/messages.js'

const READ = '__ROLE_APP__:member.read'
const REMOVE = '__ROLE_APP__:member.remove'
const words = messages.iam.shippedPermissions.__ROLE_APP__.member

function reasonOf(title: string) {
  return messages.iam.permissions.denied.replace('{permission}', title)
}

describe('usePermissionReason', () => {
  it('gives no reason to who holds the key', () => {
    const { result } = renderHookWithProviders(
      () =>
        usePermissionReason([
          READ,
        ]),
      {
        permissions: [
          READ,
        ],
      },
    )

    expect(result.current).toEqual({
      enabled: true,
      loading: false,
    })
  })

  it('names the first key the session lacks @denial-visible', () => {
    const { result } = renderHookWithProviders(
      () =>
        usePermissionReason([
          READ,
          REMOVE,
        ]),
      {
        permissions: [
          READ,
        ],
      },
    )

    expect(result.current.enabled).toBe(false)
    expect(result.current.reason).toBe(reasonOf(words.remove.title))
  })

  it('keeps the general reason for a key the catalogue does not word', () => {
    const { result } = renderHookWithProviders(() =>
      usePermissionReason([
        'partner:profile.read',
      ]),
    )

    expect(result.current.reason).toBeTruthy()
    expect(result.current.reason).not.toContain('partner:profile.read')
  })

  it('says nothing while the permissions are on their way', () => {
    const seen: ProtectedState[] = []

    function Probe() {
      seen.push(
        usePermissionReason([
          READ,
        ]),
      )

      return null
    }

    renderWithProviders(
      <ProtectedProvider
        loading
        permissions={[]}
      >
        <Probe />
      </ProtectedProvider>,
    )

    expect(seen.at(-1)).toEqual({
      enabled: false,
      loading: true,
    })
  })
})
