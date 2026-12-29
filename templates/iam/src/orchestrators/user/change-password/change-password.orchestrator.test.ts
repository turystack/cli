// turystack:file-if sign_in_password
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockUser } from '@/entities/user/index.js'
import { ChangePasswordOrchestrator } from '@/orchestrators/user/change-password/index.js'
import type { RevokeSessionsUseCase } from '@/use-cases/session/revoke-sessions/index.js'
import type { ChangeUserPasswordUseCase } from '@/use-cases/user/change-user-password/index.js'

function ownReader(userId: string) {
  return {
    reader: {
      kind: 'person' as const,
      user_id: userId,
    },
  }
}


const USER_ID: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'
const SESSION_ID: PrefixedId<'ses'> = 'ses_00UTbTz3Q02vbMIZo4Vbukdc'

function changePassword() {
  const updatePassword = {
    execute: vi.fn().mockResolvedValue(mockUser()),
  }
  const revokeSessions = {
    execute: vi.fn().mockResolvedValue({
      revoked: 1,
    }),
  }

  return {
    changePassword: new ChangePasswordOrchestrator(
      updatePassword as unknown as ChangeUserPasswordUseCase,
      revokeSessions as unknown as RevokeSessionsUseCase,
    ),
    revokeSessions,
    updatePassword,
  }
}

describe('ChangePasswordOrchestrator', () => {
  it('changes the password and signs out every other session, keeping the one it was changed from', async () => {
    const {
      changePassword: orchestrator,
      revokeSessions,
      updatePassword,
    } = changePassword()

    await orchestrator.execute({
      current_password: 'Sup3rSecret!23',
      password: 'N3wSecret!45',
      session_id: SESSION_ID,
      user_id: USER_ID,
    }, ownReader(USER_ID))

    expect(updatePassword.execute).toHaveBeenCalledWith({
      current_password: 'Sup3rSecret!23',
      password: 'N3wSecret!45',
      user_id: USER_ID,
    }, ownReader(USER_ID))
    expect(revokeSessions.execute).toHaveBeenCalledWith({
      keep_session_id: SESSION_ID,
      reason: 'password_changed',
      user_id: USER_ID,
    }, ownReader(USER_ID))
  })

  it('signs nobody out when the current password is wrong', async () => {
    const {
      changePassword: orchestrator,
      revokeSessions,
      updatePassword,
    } = changePassword()

    updatePassword.execute.mockRejectedValue(
      new iamExceptions.currentPasswordIncorrect(),
    )

    await expect(
      orchestrator.execute({
        current_password: 'Wr0ngSecret!00',
        password: 'N3wSecret!45',
        user_id: USER_ID,
      }, ownReader(USER_ID)),
    ).rejects.toThrow(iamExceptions.currentPasswordIncorrect)
    expect(revokeSessions.execute).not.toHaveBeenCalled()
  })
})
