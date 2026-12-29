// turystack:file-if company
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { SwitchSessionOrchestrator } from '@/orchestrators/session/switch-session/index.js'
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
// turystack:if workspaces
const WORKSPACE_ID: PrefixedId<'wks'> = 'wks_00UTbSSHa02u9JdR1lZSjsKO'
// turystack:end

function switchSession(
  choose = vi.fn().mockResolvedValue({
    organization_id: GLOBEX,
// turystack:if workspaces
    workspace_id: WORKSPACE_ID,
// turystack:end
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
    switchSession: new SwitchSessionOrchestrator(
      chooseScope as unknown as GetMembershipScopeUseCase,
      rescopeSession as unknown as ChangeSessionScopeUseCase,
    ),
  }
}

describe('SwitchSessionOrchestrator', () => {
  it('moves the session to the scope the person holds there, and answers it', async () => {
    const {
      chooseScope,
      rescopeSession,
      switchSession: switchTo,
    } = switchSession()

    await expect(
      switchTo.execute({
        organization_id: GLOBEX,
        organization_kind: 'customer',
        session_id: SESSION_ID,
        user_id: ANA,
      }, ownReader(ANA)),
    ).resolves.toEqual({
      organization_id: GLOBEX,
// turystack:if workspaces
      workspace_id: WORKSPACE_ID,
// turystack:end
    })
    expect(chooseScope.execute).toHaveBeenCalledWith({
      organization_id: GLOBEX,
      organization_kind: 'customer',
      user_id: ANA,
    }, ownReader(ANA))
    expect(rescopeSession.execute).toHaveBeenCalledWith({
      organization_id: GLOBEX,
      session_id: SESSION_ID,
      user_id: ANA,
// turystack:if workspaces
      workspace_id: WORKSPACE_ID,
// turystack:end
    }, ownReader(ANA))
  })

  it('leaves the session where it was when the scope is not the person’s', async () => {
    const { rescopeSession, switchSession: switchTo } = switchSession(
      vi.fn().mockRejectedValue(new iamExceptions.outOfScope()),
    )

    await expect(
      switchTo.execute({
        organization_id: GLOBEX,
        organization_kind: 'customer',
        session_id: SESSION_ID,
        user_id: ANA,
      }, ownReader(ANA)),
    ).rejects.toThrow(iamExceptions.outOfScope)
    expect(rescopeSession.execute).not.toHaveBeenCalled()
  })
})
