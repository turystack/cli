// turystack:file-if company && notice_email
import { createNotificationsTestingModule } from '@turystack/nestjs-notifications/testing'
import { describe, expect, it } from 'vitest'

import { mockOrganization } from '@/entities/organization/index.js'
import { PERMISSION } from '@/entities/permission/index.js'
import { mockUser } from '@/entities/user/index.js'
import { organizationSuspendedTopic } from '@/notifications/organization-suspended.topic.js'

const user = mockUser()
const organization = mockOrganization()

function notificationsOf() {
  return createNotificationsTestingModule({
    recipients: {
      organizations: {
        [organization.organization_id]: [
          user.user_id,
        ],
      },
      users: [
        {
          email: 'ana@acme.test',
          locale: 'pt-br',
          phone: null,
          user_id: user.user_id,
        },
      ],
    },
    topics: [
      organizationSuspendedTopic,
    ],
  })
}

const send = {
  identifier: organization.organization_id,
  organization_id: organization.organization_id,
  payload: {
    organization_name: 'Acme Viagens',
  },
}

describe('organizationSuspendedTopic', () => {
  it('e-mails who runs the organization, once, even when the queue repeats it', async () => {
    const notifications = notificationsOf()

    notifications.service.send(organizationSuspendedTopic, send)
    await notifications.flush()
    notifications.service.send(organizationSuspendedTopic, send)
    await notifications.flush()

    expect(organizationSuspendedTopic.permission).toBe(
      PERMISSION.console.organization.update,
    )
    expect(notifications.emails).toEqual([
      expect.objectContaining({
        template: 'iam.organization_suspended',
        to: [
          'ana@acme.test',
        ],
      }),
    ])
    expect(notifications.emails[0]?.html).toContain('Acme Viagens')
  })

  it('refuses a payload it cannot render before anything is queued', () => {
    const notifications = notificationsOf()

    expect(() =>
      notifications.service.send(organizationSuspendedTopic, {
        ...send,
        payload: {
          organization_name: '',
        },
      }),
    ).toThrow()
    expect(notifications.queued).toEqual([])
  })
})
