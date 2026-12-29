import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'

import { IamNotificationRecipients } from '@/notifications/iam.notification-recipients.js'

import type { ListUserContactsByIdsUseCase } from '@/use-cases/user/list-user-contacts-by-ids/index.js'

const ANA = {
// turystack:if email
  email: 'ana@acme.test',
// turystack:else
  email: null,
// turystack:end
  locale: 'pt-br',
// turystack:if phone
  phone: '+5511998877665',
// turystack:else
  phone: null,
// turystack:end
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
} as const

function recipients() {
  const contacts = {
    execute: vi.fn().mockResolvedValue([
      ANA,
    ]),
  }

  return {
    contacts,
    port: new IamNotificationRecipients(
      contacts as unknown as ListUserContactsByIdsUseCase,
    ),
  }
}

describe('IamNotificationRecipients', () => {
  it('reads the people asked for', async () => {
    const { contacts, port } = recipients()

    await expect(
      port.findUsers({
        user_ids: [
          ANA.user_id,
        ],
      }),
    ).resolves.toEqual([
      ANA,
    ])
    expect(contacts.execute).toHaveBeenCalledWith(
      {
        user_ids: [
          ANA.user_id,
        ],
      },
      {
        reader: systemReader(),
      },
    )
  })

  it('refuses an id that is no person’s before reading anything', async () => {
    const { contacts, port } = recipients()

    await expect(
      port.findUsers({
        user_ids: [
          'rol_00UTbRnXx02ycDK28bqmNXUm',
        ],
      }),
    ).rejects.toThrow()
    expect(contacts.execute).not.toHaveBeenCalled()
  })

  it('answers no team', async () => {
    const { port } = recipients()

    await expect(port.findOrganizationTeam()).resolves.toEqual([])
    await expect(port.findWorkspaceTeam()).resolves.toEqual([])
    await expect(port.findTeamOwners()).resolves.toEqual([])
  })
})
