// turystack:file-if email_proof
import { describe, expect, it } from 'vitest'

import { createNotificationsTestingModule } from '@turystack/nestjs-notifications/testing'

import { emailChangedEmail } from '@/notifications/emails/email-changed.email.js'

describe('emailChangedEmail', () => {
  it('titles the notice and names the address the account moved to', async () => {
    const notifications = createNotificationsTestingModule({
      templates: [
        emailChangedEmail,
      ],
    })

    await notifications.channels.send(
      emailChangedEmail,
      {
        email: 'ana.nova@acme.test',
      },
      {
        identifier: 'user-1',
        locale: 'en',
        to: 'ana@acme.test',
      },
    )

    expect(notifications.emails).toEqual([
      expect.objectContaining({
        subject: 'iam.emails.emailChanged.subject',
        template: 'iam.email_changed',
      }),
    ])

    const html = notifications.emails[0]?.html ?? ''

    expect(html).toMatch(/<h1[^>]*>iam\.emails\.emailChanged\.title<\/h1>/u)
    expect(html).toContain('ana.nova@acme.test')
    expect(html).toContain('iam.emails.emailChanged.note')
  })
})
