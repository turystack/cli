import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'

import type { RefreshTokenHash } from '@/entities/session/index.js'
import { CreateProvedSessionOrchestrator } from '@/orchestrators/session/create-proved-session/index.js'
import { iamExceptions } from '@/support/iam.exceptions.js'
import type { CreateSessionInput, CreateSessionUseCase } from '@/use-cases/session/create-session/index.js'
import type { VerifyUserProofUseCase } from '@/use-cases/user/verify-user-proof/index.js'

const SYSTEM = {
  reader: systemReader(),
}

// turystack:if sign_in_password
const PROVED_AT = new Date('2026-09-02T10:00:00.000Z')

// turystack:end
const session: CreateSessionInput = {
  client: 'console',
  expires_at: new Date('2026-10-07T09:41:00.000Z'),
  ip_address: null,
  method: '__SESSION_METHOD__',
  organization_id: null,
  refresh_token_hash: 'refresh-hash' as RefreshTokenHash,
  user_agent: null,
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
// turystack:if workspaces
  workspace_id: null,
// turystack:end
}

function createProvedSession() {
  const verifyProof = {
    execute: vi.fn().mockResolvedValue(undefined),
  }
  const createSession = {
    execute: vi.fn().mockResolvedValue({
      session_id: 'ses_00UTbTz3Q02vbMIZo4Vbukdc',
    }),
  }

  return {
    createSession,
    createProvedSession: new CreateProvedSessionOrchestrator(
      verifyProof as unknown as VerifyUserProofUseCase,
      createSession as unknown as CreateSessionUseCase,
    ),
    verifyProof,
  }
}

describe('CreateProvedSessionOrchestrator', () => {
  it('opens the session of a proof that still stands', async () => {
    const { createSession, createProvedSession: create, verifyProof } = createProvedSession()

    await expect(
// turystack:if sign_in_password
      create.execute({
        ...session,
        password_changed_at: PROVED_AT,
      }),
// turystack:else
      create.execute(session),
// turystack:end
    ).resolves.toEqual({
      session_id: 'ses_00UTbTz3Q02vbMIZo4Vbukdc',
    })
    expect(verifyProof.execute).toHaveBeenCalledWith({
// turystack:if sign_in_password
      password_changed_at: PROVED_AT,
// turystack:end
      user_id: session.user_id,
    }, SYSTEM)
    expect(createSession.execute).toHaveBeenCalledWith(session, SYSTEM)
  })

// turystack:if sign_in_password
  it('opens nothing once the password changed after the proof', async () => {
// turystack:else
  it('opens nothing once the account was removed after the proof', async () => {
// turystack:end
    const { createSession, createProvedSession: create, verifyProof } = createProvedSession()

    verifyProof.execute.mockRejectedValue(new iamExceptions.invalidCredentials())

    await expect(
// turystack:if sign_in_password
      create.execute({
        ...session,
        password_changed_at: PROVED_AT,
      }),
// turystack:else
      create.execute(session),
// turystack:end
    ).rejects.toThrow(iamExceptions.invalidCredentials)
    expect(createSession.execute).not.toHaveBeenCalled()
  })
})
