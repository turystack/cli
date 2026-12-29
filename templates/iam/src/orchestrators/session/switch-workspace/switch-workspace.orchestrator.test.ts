// turystack:file-if workspaces
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { SwitchWorkspaceOrchestrator } from '@/orchestrators/session/switch-workspace/index.js'
import type { GetMembershipScopeUseCase } from '@/use-cases/membership/get-membership-scope/index.js'
import type { ChangeSessionScopeUseCase } from '@/use-cases/session/change-session-scope/index.js'

function ownReader(userId: string) {
  return {
    reader: {
      kind: 'person' as const,
      user_id: userId,
    },
  }
}


const ANA: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'
const GLOBEX: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmz'
const SESSION_ID: PrefixedId<'ses'> = 'ses_00UTbTz3Q02vbMIZo4Vbukdc'
const WORKSPACE_ID: PrefixedId<'wks'> = 'wks_00UTbSSHa02u9JdR1lZSjsKO'

function switchWorkspace(
  choose = vi.fn().mockResolvedValue({
    organization_id: GLOBEX,
    workspace_id: WORKSPACE_ID,
  }),
) {
  const chooseScope = {
    execute: choose,
  }
  const rescopeSession = {
    execute: vi.fn().mockResolvedValue(undefined),
  }

  return {
    chooseScope,
    rescopeSession,
    switchWorkspace: new SwitchWorkspaceOrchestrator(
      chooseScope as unknown as GetMembershipScopeUseCase,
      rescopeSession as unknown as ChangeSessionScopeUseCase,
    ),
  }
}

describe('SwitchWorkspaceOrchestrator', () => {
  it('moves the session to a workspace of its organization, and answers the scope', async () => {
    const {
      chooseScope,
      rescopeSession,
      switchWorkspace: switchTo,
    } = switchWorkspace()

    await expect(
      switchTo.execute({
        organization_id: GLOBEX,
        organization_kind: 'customer',
        session_id: SESSION_ID,
        user_id: ANA,
        workspace_id: WORKSPACE_ID,
      }, ownReader(ANA)),
    ).resolves.toEqual({
      organization_id: GLOBEX,
      workspace_id: WORKSPACE_ID,
    })
    expect(chooseScope.execute).toHaveBeenCalledWith({
      organization_id: GLOBEX,
      organization_kind: 'customer',
      user_id: ANA,
      workspace_id: WORKSPACE_ID,
    }, ownReader(ANA))
    expect(rescopeSession.execute).toHaveBeenCalledWith({
      organization_id: GLOBEX,
      session_id: SESSION_ID,
      user_id: ANA,
      workspace_id: WORKSPACE_ID,
    }, ownReader(ANA))
  })

  it('leaves the session where it was when the workspace is not the person’s', async () => {
    const { rescopeSession, switchWorkspace: switchTo } = switchWorkspace(
      vi.fn().mockRejectedValue(new iamExceptions.outOfScope()),
    )

    await expect(
      switchTo.execute({
        organization_id: GLOBEX,
        organization_kind: 'customer',
        session_id: SESSION_ID,
        user_id: ANA,
        workspace_id: WORKSPACE_ID,
      }, ownReader(ANA)),
    ).rejects.toThrow(iamExceptions.outOfScope)
    expect(rescopeSession.execute).not.toHaveBeenCalled()
  })
})
