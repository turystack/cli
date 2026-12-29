// turystack:file-if customer_notice_email
import { describe, expect, it } from 'vitest'

import { createNotificationsTestingModule } from '@turystack/nestjs-notifications/testing'

import { customerAccountEmail } from '@/notifications/emails/customer-account.email.js'

describe('customerAccountEmail', () => {
  it('says how to enter the account', async () => {
    const notifications = createNotificationsTestingModule({
      templates: [
        customerAccountEmail,
      ],
    })

    await notifications.channels.send(
      customerAccountEmail,
      {
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
      },
      {
        identifier: 'usr_00UTbTGAj02vptbQdLyYx7M8',
        locale: 'en',
        to: 'bia@acme.test',
      },
    )

    const [email] = notifications.emails

    expect(email?.subject).toBe('iam.emails.customerAccount.subject')
    expect(email?.html).toContain('iam.emails.customerAccount.body')
  })
})
