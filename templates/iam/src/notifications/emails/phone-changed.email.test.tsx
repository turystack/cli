// turystack:file-if email_proof && phone_proof
import { describe, expect, it } from 'vitest'

import { createNotificationsTestingModule } from '@turystack/nestjs-notifications/testing'

import { phoneChangedEmail } from '@/notifications/emails/phone-changed.email.js'

describe('phoneChangedEmail', () => {
  it('titles the notice and names the masked number the account moved to', async () => {
    const notifications = createNotificationsTestingModule({
      templates: [
        phoneChangedEmail,
      ],
    })

    await notifications.channels.send(
      phoneChangedEmail,
      {
        phone: '•••• 7665',
      },
      {
        identifier: 'user-1',
        locale: 'en',
        to: 'ana@acme.test',
      },
    )

    expect(notifications.emails).toEqual([
      expect.objectContaining({
        subject: 'iam.emails.phoneChanged.subject',
        template: 'iam.phone_changed',
      }),
    ])

    const html = notifications.emails[0]?.html ?? ''

    expect(html).toMatch(/<h1[^>]*>iam\.emails\.phoneChanged\.title<\/h1>/u)
    expect(html).toContain('•••• 7665')
    expect(html).toContain('iam.emails.phoneChanged.note')
  })
})
