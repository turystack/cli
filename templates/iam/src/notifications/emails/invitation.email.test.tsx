// turystack:file-if invite_email
import { describe, expect, it } from 'vitest'

import { createNotificationsTestingModule } from '@turystack/nestjs-notifications/testing'

import { invitationEmail } from '@/notifications/emails/invitation.email.js'

describe('invitationEmail', () => {
  it('titles the invitation, names the organization and links the acceptance', async () => {
    const notifications = createNotificationsTestingModule({
      templates: [
        invitationEmail,
      ],
    })

    await notifications.channels.send(
      invitationEmail,
      {
        link: 'https://auth.acme.test/invitation?token=t',
        organization_name: 'Acme Viagens',
        token: 't',
      },
      {
        identifier: 'invitation-1',
        locale: 'en',
        to: 'bia@acme.test',
      },
    )

    const html = notifications.emails[0]?.html ?? ''

    expect(html).toMatch(/<h1[^>]*>iam\.emails\.invitation\.title<\/h1>/u)
    expect(html).toContain('Acme Viagens')
    expect(html).toContain('href="https://auth.acme.test/invitation?token=t"')
    expect(html).toContain('iam.emails.invitation.action')
    expect(notifications.emails[0]?.subject).toContain('Acme Viagens')
  })
})
