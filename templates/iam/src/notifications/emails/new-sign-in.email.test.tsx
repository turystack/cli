// turystack:file-if notice_email
import { describe, expect, it } from 'vitest'

import { createNotificationsTestingModule } from '@turystack/nestjs-notifications/testing'

import { newSignInEmail } from '@/notifications/emails/new-sign-in.email.js'

async function htmlOf(device: string | null) {
  const notifications = createNotificationsTestingModule({
    templates: [
      newSignInEmail,
    ],
  })

  await notifications.channels.send(
    newSignInEmail,
    {
      device,
    },
    {
      identifier: 'session-1',
      locale: 'en',
      to: 'ana@acme.test',
    },
  )

  expect(notifications.emails).toEqual([
    expect.objectContaining({
      subject: 'iam.emails.newSignIn.subject',
      template: 'iam.new_sign_in',
    }),
  ])

  return notifications.emails[0]?.html ?? ''
}

describe('newSignInEmail', () => {
  it('titles the notice and names the device that signed in', async () => {
    const html = await htmlOf('Chrome on macOS')

    expect(html).toMatch(/<h1[^>]*>iam\.emails\.newSignIn\.title<\/h1>/u)
    expect(html).toContain('Chrome on macOS')
    expect(html).toContain('iam.emails.newSignIn.note')
  })

  it('says the device is unknown when the browser named none', async () => {
    await expect(htmlOf(null)).resolves.toContain(
      'iam.emails.newSignIn.unknownDevice',
    )
  })
})
