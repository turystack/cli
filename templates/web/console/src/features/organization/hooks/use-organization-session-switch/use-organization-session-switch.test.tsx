import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiFailure, renderHookWithProviders } from '@turystack/react-testing'
import { toast } from '@turystack/react-ui'

import { makeProfile } from '@/support/test/fixtures/profile'

import { useOrganizationSessionSwitch } from './use-organization-session-switch'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { switchSession } from '@/~sdk/session/switch-session'
// turystack:if workspaces
import { switchWorkspace } from '@/~sdk/session/switch-workspace'
// turystack:end
import messages from '@/i18n/__BASE_LOCALE__/index'

const move = vi.fn()

answerWith(switchSession, move)

// turystack:if workspaces
const moveInside = vi.fn()

answerWith(switchWorkspace, moveInside)

// turystack:end
vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.iam.switcher
const ROTA = 'org_00UTbSCJ702uW0G0DigW4WMC'

beforeEach(() => {
  vi.mocked(toast.error).mockClear()
  vi.mocked(toast.success).mockClear()
  move.mockClear()
})

describe('useOrganizationSessionSwitch', () => {
  it('moves the session, and says where it is now', async () => {
    move.mockResolvedValue(makeProfile())

    const { result } = renderHookWithProviders(() =>
      useOrganizationSessionSwitch(),
    )

    await result.current(
      {
        organization_id: ROTA,
      },
      'Rota Sul',
    )

    expect(move).toHaveBeenCalledWith({
      body: {
        organization_id: ROTA,
      },
    })
    expect(toast.success).toHaveBeenCalledWith(
      copy.switched.replace('{name}', 'Rota Sul'),
    )
  })

  // turystack:if workspaces
  it('moves the session into a workspace of the same organization', async () => {
    const workspaceId = 'wks_00UTbSSHa02u9JdR1lZSjsKO'

    moveInside.mockResolvedValue(makeProfile())

    const { result } = renderHookWithProviders(() =>
      useOrganizationSessionSwitch(),
    )

    await result.current(
      {
        workspace_id: workspaceId,
      },
      'Vendas',
    )

    expect(moveInside).toHaveBeenCalledWith({
      body: {
        workspace_id: workspaceId,
      },
    })
    expect(move).not.toHaveBeenCalled()
    expect(toast.success).toHaveBeenCalledWith(
      copy.switched.replace('{name}', 'Vendas'),
    )
  })

  // turystack:end
  it('says a move the API refused, in its words', async () => {
    move.mockRejectedValue(apiFailure(403, 'access.forbidden', 'Forbidden'))

    const { result } = renderHookWithProviders(() =>
      useOrganizationSessionSwitch(),
    )

    await result.current(
      {
        organization_id: ROTA,
      },
      'Rota Sul',
    )

    expect(toast.error).toHaveBeenCalledWith(copy.notSwitched, {
      description: messages.access.errors.forbidden,
    })
  })
})
