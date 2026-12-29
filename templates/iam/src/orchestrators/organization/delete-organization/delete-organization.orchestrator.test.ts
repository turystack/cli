// turystack:file-if workspaces
import { NEXT_OWN_ORGANIZATION_QUERY } from '@/entities/organization/index.js'
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'

import { omit } from '@turystack/utils'


import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockOrganization } from '@/entities/organization/index.js'
import { DeleteOrganizationOrchestrator } from '@/orchestrators/organization/delete-organization/index.js'
import type { RevokeOrganizationInvitationsUseCase } from '@/use-cases/invitation/revoke-organization-invitations/index.js'
import type { GetMembershipScopeUseCase } from '@/use-cases/membership/get-membership-scope/index.js'
import type { DeleteOrganizationMembershipsUseCase } from '@/use-cases/membership/delete-organization-memberships/index.js'
import type { DeleteOrganizationUseCase } from '@/use-cases/organization/delete-organization/index.js'
import type { ListOrganizationsUseCase } from '@/use-cases/organization/list-organizations/index.js'
import type { ChangeSessionOrganizationUseCase } from '@/use-cases/session/change-session-organization/index.js'
import type { ChangeSessionScopeUseCase } from '@/use-cases/session/change-session-scope/index.js'
import type { DeleteOrganizationWorkspacesUseCase } from '@/use-cases/workspace/delete-organization-workspaces/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'
const NEXT_ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbSCJ702uW0G0DigW4WMC'
const SESSION_ID: PrefixedId<'ses'> = 'ses_00UTbTz3Q02vbMIZo4Vbukdc'
const USER_ID: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'
// What follows the removal is the person's own.
const OWN = {
  reader: {
    kind: 'person',
    user_id: USER_ID,
  },
}

const INPUT: Parameters<DeleteOrganizationOrchestrator['execute']>[0] = {
  organization_id: ORGANIZATION_ID,
  organization_kind: 'customer' as const,
  session_id: SESSION_ID,
  user_id: USER_ID,
}

function deleteOrganization({
  discard = vi.fn().mockResolvedValue(mockOrganization()),
  left = [] as {
    organization_id: PrefixedId<'org'>
  }[],
} = {}) {
  const order: string[] = []
  const step = (name: string) =>
    vi.fn(async () => {
      order.push(name)
    })
  const discardOrganization = {
    execute: vi.fn(async (...input: unknown[]) => {
      order.push('discard')

      return discard(...input)
    }),
  }
  const removeOrganizationMemberships = {
    execute: step('memberships'),
  }
  const revokeOrganizationInvitations = {
    execute: step('invitations'),
  }
  const discardOrganizationWorkspaces = {
    execute: step('workspaces'),
  }
  const clearSessionOrganization = {
    execute: step('sessions'),
  }
  const listOrganizations = {
    execute: vi.fn().mockResolvedValue({
      data: left,
    }),
  }
  const chooseScope = {
    execute: vi.fn().mockResolvedValue({
      organization_id: NEXT_ORGANIZATION_ID,
      workspace_id: null,
    }),
  }
  const rescopeSession = {
    execute: step('rescope'),
  }

  return {
    chooseScope,
    clearSessionOrganization,
    deleteOrganization: new DeleteOrganizationOrchestrator(
      discardOrganization as unknown as DeleteOrganizationUseCase,
      removeOrganizationMemberships as unknown as DeleteOrganizationMembershipsUseCase,
      revokeOrganizationInvitations as unknown as RevokeOrganizationInvitationsUseCase,
      discardOrganizationWorkspaces as unknown as DeleteOrganizationWorkspacesUseCase,
      clearSessionOrganization as unknown as ChangeSessionOrganizationUseCase,
      listOrganizations as unknown as ListOrganizationsUseCase,
      chooseScope as unknown as GetMembershipScopeUseCase,
      rescopeSession as unknown as ChangeSessionScopeUseCase,
    ),
    discardOrganization,
    discardOrganizationWorkspaces,
    listOrganizations,
    order,
    removeOrganizationMemberships,
    rescopeSession,
    revokeOrganizationInvitations,
  }
}

describe('DeleteOrganizationOrchestrator', () => {
  it('discards the organization, then its memberships, its invitations, its workspaces, and moves its sessions out', async () => {
    const {
      clearSessionOrganization,
      deleteOrganization: remove,
      discardOrganization,
      discardOrganizationWorkspaces,
      listOrganizations,
      order,
      removeOrganizationMemberships,
      revokeOrganizationInvitations,
    } = deleteOrganization()
    const scope = {
      organization_id: ORGANIZATION_ID,
    }

    await expect(remove.execute(INPUT, SYSTEM)).resolves.toMatchObject({
      organization_id: INPUT.organization_id,
    })

    expect(order).toEqual([
      'discard',
      'memberships',
      'invitations',
      'workspaces',
      'sessions',
    ])
    expect(discardOrganization.execute).toHaveBeenCalledWith({
      organization_id: ORGANIZATION_ID,
    }, SYSTEM)
    expect(removeOrganizationMemberships.execute).toHaveBeenCalledWith(scope, SYSTEM)
    expect(revokeOrganizationInvitations.execute).toHaveBeenCalledWith(scope, SYSTEM)
    expect(discardOrganizationWorkspaces.execute).toHaveBeenCalledWith(scope, SYSTEM)
    expect(clearSessionOrganization.execute).toHaveBeenCalledWith(scope, SYSTEM)
    expect(listOrganizations.execute).toHaveBeenCalledWith({
      kind: 'customer',
      member_id: USER_ID,
      query: NEXT_OWN_ORGANIZATION_QUERY,
    }, OWN)
  })

  it('moves the session that deleted to the oldest organization the person has left', async () => {
    const { chooseScope, deleteOrganization: remove, order, rescopeSession } =
      deleteOrganization({
        left: [
          {
            organization_id: NEXT_ORGANIZATION_ID,
          },
        ],
      })

    await remove.execute(INPUT, SYSTEM)

    expect(order.at(-1)).toBe('rescope')
    expect(chooseScope.execute).toHaveBeenCalledWith({
      organization_id: NEXT_ORGANIZATION_ID,
      organization_kind: 'customer',
      user_id: USER_ID,
    }, OWN)
    expect(rescopeSession.execute).toHaveBeenCalledWith({
      organization_id: NEXT_ORGANIZATION_ID,
      session_id: SESSION_ID,
      user_id: USER_ID,
      workspace_id: null,
    }, OWN)
  })

  it('leaves a session with no session id where the clearing put it', async () => {
    const { deleteOrganization: remove, listOrganizations, rescopeSession } =
      deleteOrganization({
        left: [
          {
            organization_id: NEXT_ORGANIZATION_ID,
          },
        ],
      })
    const withoutSession = omit(INPUT, ['session_id'])

    await remove.execute(withoutSession, SYSTEM)

    expect(listOrganizations.execute).not.toHaveBeenCalled()
    expect(rescopeSession.execute).not.toHaveBeenCalled()
  })

  it('touches nothing else when the organization is not the session one', async () => {
    const { deleteOrganization: remove, order } = deleteOrganization({
      discard: vi
        .fn()
        .mockRejectedValue(new iamExceptions.organizationNotFound()),
    })

    await expect(
      remove.execute({
        ...INPUT,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.organizationNotFound)
    expect(order).toEqual([
      'discard',
    ])
  })
})
