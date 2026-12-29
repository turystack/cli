// turystack:file-if workspaces
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockWorkspace } from '@/entities/workspace/index.js'
import { DeleteWorkspaceOrchestrator } from '@/orchestrators/workspace/delete-workspace/index.js'
import type { RevokeWorkspaceInvitationsUseCase } from '@/use-cases/invitation/revoke-workspace-invitations/index.js'
import type { DeleteWorkspaceMembershipsUseCase } from '@/use-cases/membership/delete-workspace-memberships/index.js'
import type { ChangeSessionWorkspaceUseCase } from '@/use-cases/session/change-session-workspace/index.js'
import type { DeleteWorkspaceUseCase } from '@/use-cases/workspace/delete-workspace/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'
const WORKSPACE_ID: PrefixedId<'wks'> = 'wks_00UTbSSHa02u9JdR1lZSjsKO'

function deleteWorkspace(discard = vi.fn().mockResolvedValue(mockWorkspace())) {
  const order: string[] = []
  const step = (name: string) =>
    vi.fn(async () => {
      order.push(name)
    })
  const discardWorkspace = {
    execute: vi.fn(async (...input: unknown[]) => {
      order.push('discard')

      return discard(...input)
    }),
  }
  const removeWorkspaceMemberships = {
    execute: step('memberships'),
  }
  const revokeWorkspaceInvitations = {
    execute: step('invitations'),
  }
  const clearSessionWorkspace = {
    execute: step('sessions'),
  }

  return {
    clearSessionWorkspace,
    deleteWorkspace: new DeleteWorkspaceOrchestrator(
      discardWorkspace as unknown as DeleteWorkspaceUseCase,
      removeWorkspaceMemberships as unknown as DeleteWorkspaceMembershipsUseCase,
      revokeWorkspaceInvitations as unknown as RevokeWorkspaceInvitationsUseCase,
      clearSessionWorkspace as unknown as ChangeSessionWorkspaceUseCase,
    ),
    discardWorkspace,
    order,
    removeWorkspaceMemberships,
    revokeWorkspaceInvitations,
  }
}

describe('DeleteWorkspaceOrchestrator', () => {
  it('discards the workspace, then its memberships, its invitations, moves its sessions out and answers it', async () => {
    const workspace = mockWorkspace()
    const {
      clearSessionWorkspace,
      deleteWorkspace: remove,
      discardWorkspace,
      order,
      removeWorkspaceMemberships,
      revokeWorkspaceInvitations,
    } = deleteWorkspace(vi.fn().mockResolvedValue(workspace))
    const scope = {
      workspace_id: WORKSPACE_ID,
    }

    const workspaceDeleted = await remove.execute({
      organization_id: ORGANIZATION_ID,
      workspace_id: WORKSPACE_ID,
    }, SYSTEM)

    expect(workspaceDeleted).toBe(workspace)
    expect(order).toEqual([
      'discard',
      'memberships',
      'invitations',
      'sessions',
    ])
    expect(discardWorkspace.execute).toHaveBeenCalledWith({
      organization_id: ORGANIZATION_ID,
      workspace_id: WORKSPACE_ID,
    }, SYSTEM)
    expect(removeWorkspaceMemberships.execute).toHaveBeenCalledWith(scope, SYSTEM)
    expect(revokeWorkspaceInvitations.execute).toHaveBeenCalledWith(scope, SYSTEM)
    expect(clearSessionWorkspace.execute).toHaveBeenCalledWith(scope, SYSTEM)
  })

  it('touches nothing else when the workspace may not go', async () => {
    const { deleteWorkspace: remove, order } = deleteWorkspace(
      vi.fn().mockRejectedValue(new iamExceptions.defaultWorkspace()),
    )

    await expect(
      remove.execute({
        organization_id: ORGANIZATION_ID,
        workspace_id: WORKSPACE_ID,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.defaultWorkspace)
    expect(order).toEqual([
      'discard',
    ])
  })
})
