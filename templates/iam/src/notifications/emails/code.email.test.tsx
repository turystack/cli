// turystack:file-if email_proof
import { describe, expect, it } from 'vitest'

import { createNotificationsTestingModule } from '@turystack/nestjs-notifications/testing'

import { codeEmail } from '@/notifications/emails/code.email.js'

describe('codeEmail', () => {
  it('titles the message and shows the code on its own, with the note under it', async () => {
    const notifications = createNotificationsTestingModule({
      templates: [
        codeEmail,
      ],
    })

    await notifications.channels.send(
      codeEmail,
      {
        code: '123456',
        purpose: '__OTP_PURPOSE__',
      },
      {
        identifier: 'otp-1',
        locale: 'en',
        to: 'ana@acme.test',
      },
    )

    expect(notifications.emails).toEqual([
      expect.objectContaining({
        subject: 'iam.emails.code.subject',
        template: 'iam.code',
      }),
    ])

    const html = notifications.emails[0]?.html ?? ''

    expect(html).toMatch(/<h1[^>]*>iam\.emails\.code\.title<\/h1>/u)
    expect(html).toContain('>123456<')
    expect(html).toContain('iam.emails.code.note')
    expect(notifications.emails[0]?.text).toContain('123456')
  })
})
