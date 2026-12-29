// turystack:file-if sign_in_password && notice_email
import { describe, expect, it } from 'vitest'

import { createNotificationsTestingModule } from '@turystack/nestjs-notifications/testing'

import { passwordChangedEmail } from '@/notifications/emails/password-changed.email.js'

describe('passwordChangedEmail', () => {
  it('titles the notice, says what happened and what to do next', async () => {
    const notifications = createNotificationsTestingModule({
      templates: [
        passwordChangedEmail,
      ],
    })

    await notifications.channels.send(
      passwordChangedEmail,
      {
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
      },
      {
        identifier: 'notice-1',
        locale: 'en',
        to: 'ana@acme.test',
      },
    )

    expect(notifications.emails).toEqual([
      expect.objectContaining({
        subject: 'iam.emails.passwordChanged.subject',
        template: 'iam.password_changed',
      }),
    ])

    const html = notifications.emails[0]?.html ?? ''

    expect(html).toMatch(/<h1[^>]*>iam\.emails\.passwordChanged\.title<\/h1>/u)
    expect(html).toContain('iam.emails.passwordChanged.body')
    expect(html).toContain('iam.emails.passwordChanged.note')
  })
})
