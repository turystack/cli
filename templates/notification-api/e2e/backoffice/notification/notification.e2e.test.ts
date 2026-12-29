// turystack:file-if notice_preference && app_backoffice
// turystack:if notice_in_app
import { assert, describe, expect, it } from 'vitest'

import { eventually } from '@turystack/nestjs-testing/e2e'

import { operator, requestAs, type Session } from '../../support/harness.js'

// The worker writes the notice after the sign-in answered.
const NOTICE_TIMEOUT_MILLISECONDS = 60_000

async function noticesOf(session: Session) {
  const { body } = await requestAs(
    session,
    'backoffice',
    'GET',
    'notifications',
  ).expect(200)

  return body
}

async function unreadOf(session: Session): Promise<number> {
  const { body } = await requestAs(
    session,
    'backoffice',
    'GET',
    'notifications/counts',
  ).expect(200)

  return body.unread
}

async function firstNoticeOf(session: Session) {
  const { data } = await eventually(
    () => noticesOf(session),
    (page) => page.data.length > 0,
    {
      timeoutMilliseconds: NOTICE_TIMEOUT_MILLISECONDS,
      what: `the sign-in notice of ${session.user_id}`,
    },
  )
  const notice = data.at(-1)

  assert(notice, 'the inbox came without the notice')

  return notice
}
// turystack:else
import { describe, expect, it } from 'vitest'

import { operator, requestAs } from '../../support/harness.js'
// turystack:end

describe('backoffice notifications (e2e)', () => {
// turystack:if notice_in_app
  it('tells the person of a sign-in, and marks it read, unread and all of them read @backoffice.listNotifications:default @backoffice.countNotifications:default @backoffice.markNotificationRead:default @backoffice.markNotificationUnread:default @backoffice.markAllNotificationsRead:default', async () => {
    const person = await operator()
    const notice = await firstNoticeOf(person)
    const mark = (action: string) =>
      requestAs(
        person,
        'backoffice',
        'POST',
        `notifications/${notice.notification_id}:${action}`,
      ).expect(200)

    expect(notice).toMatchObject({
      category: 'security',
      read_at: null,
      topic: 'iam.new_sign_in',
    })

    const unread = await unreadOf(person)

    expect((await mark('mark-read')).body.read_at).toEqual(expect.any(String))
    expect(await unreadOf(person)).toBe(unread - 1)
    expect((await mark('mark-unread')).body.read_at).toBeNull()

    await requestAs(
      person,
      'backoffice',
      'POST',
      'notifications:mark-all-read',
    ).expect(200)

    expect(await unreadOf(person)).toBe(0)
  })

  it('answers not found for the notice of another person', async () => {
    const person = await operator()
    const stranger = await operator()
    const notice = await firstNoticeOf(person)

    await requestAs(
      stranger,
      'backoffice',
      'POST',
      `notifications/${notice.notification_id}:mark-read`,
    ).expect(404)
  })

// turystack:end
  it('keeps the switch the person turned off, and leaves the others on @backoffice.listNotificationPreferences:default @backoffice.updateNotificationPreferences:default', async () => {
    const person = await operator()
    const { body } = await requestAs(
      person,
      'backoffice',
      'GET',
      'notification-preferences',
    ).expect(200)
    const [first, ...others] = body.preferences

    expect(first.enabled).toBe(true)

    const changed = {
      ...first,
      enabled: false,
    }

    await requestAs(person, 'backoffice', 'PATCH', 'notification-preferences')
      .send({
        preferences: [
          changed,
        ],
      })
      .expect(200)

    const read = await requestAs(
      person,
      'backoffice',
      'GET',
      'notification-preferences',
    ).expect(200)

    expect(read.body.preferences).toEqual([
      changed,
      ...others,
    ])
  })
})
