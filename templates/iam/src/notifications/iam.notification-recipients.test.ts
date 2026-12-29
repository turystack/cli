import { systemReader } from '@turystack/nestjs-context'
import { defineTopic } from '@turystack/nestjs-notifications'
import { createNotificationsTestingModule } from '@turystack/nestjs-notifications/testing'
import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { IamNotificationRecipients } from '@/notifications/iam.notification-recipients.js'

import type { ListAdministratorUserIdsUseCase } from '@/use-cases/membership/list-administrator-user-ids/index.js'
import type { ListTeamUserIdsUseCase } from '@/use-cases/membership/list-team-user-ids/index.js'
import type { ListUserContactsByIdsUseCase } from '@/use-cases/user/list-user-contacts-by-ids/index.js'

const SYSTEM = {
  reader: systemReader(),
}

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

const ORGANIZATION_ID = 'org_00UTbS6uO030GzsnP45TGzmy'
// turystack:if workspaces
const WORKSPACE_ID = 'wks_00UTbS6uO030GzsnP45TGzmy'
// turystack:end
const PERMISSION = 'console:member.read'

function recipients(team: readonly string[] = [ANA.user_id]) {
  const administrators = {
    execute: vi.fn().mockResolvedValue([
      ANA.user_id,
    ]),
  }
  const contacts = {
    execute: vi.fn(async (input: { user_ids: readonly string[] }) =>
      input.user_ids.length === 0
        ? []
        : [
            ANA,
          ],
    ),
  }
  const teams = {
    execute: vi.fn().mockResolvedValue(team),
  }

  return {
    administrators,
    contacts,
    port: new IamNotificationRecipients(
      contacts as unknown as ListUserContactsByIdsUseCase,
      teams as unknown as ListTeamUserIdsUseCase,
      administrators as unknown as ListAdministratorUserIdsUseCase,
    ),
    teams,
  }
}

const teamNotice = defineTopic({
  category: 'team',
  channels: {
    inApp: true,
  },
  id: 'test.team_notice',
  mandatory: true,
  payload: z.object({}),
  permission: PERMISSION,
  recipients: 'team',
})

async function receiversOf(port: IamNotificationRecipients) {
  const notifications = createNotificationsTestingModule({
    recipients: port,
    topics: [
      teamNotice,
    ],
  })

  notifications.service.send(teamNotice, {
    identifier: 'notice-1',
    organization_id: ORGANIZATION_ID,
    payload: {},
  })
  await notifications.flush()

  return notifications.stores.inbox.records.map((record) => record.user_id)
}

describe('IamNotificationRecipients', () => {
  it('reads the people asked for, without the team', async () => {
    const { port, teams } = recipients()

    await expect(
      port.findUsers({
        user_ids: [
          ANA.user_id,
        ],
      }),
    ).resolves.toEqual([
      ANA,
    ])
    expect(teams.execute).not.toHaveBeenCalled()
  })

// turystack:if workspaces
  it('asks for the team of the organization or of the workspace that holds the permission', async () => {
    const { port, teams } = recipients()

    await port.findOrganizationTeam({
      organization_id: ORGANIZATION_ID,
      permission: PERMISSION,
    })
    await port.findWorkspaceTeam({
      permission: PERMISSION,
      workspace_id: WORKSPACE_ID,
    })

    expect(teams.execute.mock.calls).toEqual([
      [
        {
          organization_id: ORGANIZATION_ID,
          permission: PERMISSION,
        },
        SYSTEM,
      ],
      [
        {
          permission: PERMISSION,
          workspace_id: WORKSPACE_ID,
        },
        SYSTEM,
      ],
    ])
  })

  it('answers who runs the organization, or the workspace when the notice names no organization', async () => {
    const { administrators, port } = recipients()

    await port.findTeamOwners({
      organization_id: ORGANIZATION_ID,
      workspace_id: WORKSPACE_ID,
    })
    await port.findTeamOwners({
      organization_id: null,
      workspace_id: WORKSPACE_ID,
    })

    expect(administrators.execute.mock.calls).toEqual([
      [
        {
          organization_id: ORGANIZATION_ID,
        },
        SYSTEM,
      ],
      [
        {
          workspace_id: WORKSPACE_ID,
        },
        SYSTEM,
      ],
    ])
  })
// turystack:else
  it('asks for the team of the organization that holds the permission', async () => {
    const { port, teams } = recipients()

    await port.findOrganizationTeam({
      organization_id: ORGANIZATION_ID,
      permission: PERMISSION,
    })

    expect(teams.execute.mock.calls).toEqual([
      [
        {
          organization_id: ORGANIZATION_ID,
          permission: PERMISSION,
        },
        SYSTEM,
      ],
    ])
  })

  it('answers who runs the organization', async () => {
    const { administrators, port } = recipients()

    await port.findTeamOwners({
      organization_id: ORGANIZATION_ID,
    })

    expect(administrators.execute.mock.calls).toEqual([
      [
        {
          organization_id: ORGANIZATION_ID,
        },
        SYSTEM,
      ],
    ])
  })
// turystack:end

  it('refuses an id that is no person’s before reading anything', async () => {
    const { contacts, port } = recipients()

    await expect(
      port.findUsers({
        user_ids: [
          ORGANIZATION_ID,
        ],
      }),
    ).rejects.toThrow()
    expect(contacts.execute).not.toHaveBeenCalled()
  })

  it('delivers a team notice to who holds its permission', async () => {
    const { administrators, port } = recipients()

    await expect(receiversOf(port)).resolves.toEqual([
      ANA.user_id,
    ])
    expect(administrators.execute).not.toHaveBeenCalled()
  })

  it('delivers a mandatory team notice nobody would get to who runs the organization', async () => {
    const { port } = recipients([])

    await expect(receiversOf(port)).resolves.toEqual([
      ANA.user_id,
    ])
  })
})
