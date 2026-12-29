// turystack:file-if company && notice_email
import { describe, expect, it } from 'vitest'

import { createNotificationsTestingModule } from '@turystack/nestjs-notifications/testing'

import { organizationSuspendedEmail } from '@/notifications/emails/organization-suspended.email.js'

describe('organizationSuspendedEmail', () => {
  it('titles the notice, says what happened and what to do next', async () => {
    const notifications = createNotificationsTestingModule({
      templates: [
        organizationSuspendedEmail,
      ],
    })

    await notifications.channels.send(
      organizationSuspendedEmail,
      {
        organization_name: 'Acme Viagens',
      },
      {
        identifier: 'notice-1',
        locale: 'en',
        to: 'ana@acme.test',
      },
    )

    expect(notifications.emails).toEqual([
      expect.objectContaining({
        subject: expect.stringContaining('iam.emails.organizationSuspended.subject'),
        template: 'iam.organization_suspended',
      }),
    ])

    const html = notifications.emails[0]?.html ?? ''

    expect(html).toMatch(/<h1[^>]*>iam\.emails\.organizationSuspended\.title<\/h1>/u)
    expect(html).toContain('Acme Viagens')
    expect(html).toContain('iam.emails.organizationSuspended.note')
  })
})
