import { createNotificationsTestingModule } from '@turystack/nestjs-notifications/testing'
import { describe, expect, it } from 'vitest'

import { iamTopics } from '@/notifications/iam.topics.js'

describe('iamTopics', () => {
  it('lists every topic the domain sends, each id once', () => {
    const ids = iamTopics.map((topic) => topic.id)

    expect(ids).toEqual([
      'iam.code',
// turystack:if customer_by_team
      'iam.customer_account',
// turystack:end
// turystack:if email_proof
      'iam.email_changed',
// turystack:end
// turystack:if invite_email || invite_whatsapp
      'iam.invitation',
// turystack:end
// turystack:if notice
      'iam.new_sign_in',
// turystack:end
// turystack:if company && notice_email
      'iam.organization_suspended',
// turystack:end
// turystack:if sign_in_password && notice_email
      'iam.password_changed',
// turystack:end
// turystack:if email_proof && phone_proof
      'iam.phone_changed',
// turystack:end
    ])
    expect(new Set(ids).size).toBe(ids.length)
  })

// turystack:if notice
  it('lets the person turn off the notice of a new sign-in alone', () => {
    expect(
      iamTopics.filter((topic) => !topic.mandatory).map((topic) => topic.id),
    ).toEqual([
      'iam.new_sign_in',
    ])
  })
// turystack:else
  it('always reaches the person: every topic is mandatory', () => {
    expect(iamTopics.every((topic) => topic.mandatory)).toBe(true)
  })
// turystack:end

  it('registers in one notifications module, with the templates of every topic', () => {
    const notifications = createNotificationsTestingModule({
      topics: iamTopics,
    })

    expect(notifications.queued).toEqual([])
  })
})
