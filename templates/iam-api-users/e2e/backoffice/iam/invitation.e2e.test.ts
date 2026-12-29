import { describe, expect, it } from 'vitest'

import {
  siteOrigin,
  smoke,
  testRun,
  testTarget,
} from '@turystack/nestjs-testing/e2e'

import {
  invite,
  inviteeOf,
  offerLink,
  operator,
  requestAs,
  shippedRole,
  tokenOf,
  uniqueEmail,
// turystack:if invite_to_email && invite_to_phone
  uniquePhone,
// turystack:end
} from '../../support/harness.js'

describe('backoffice invitations (e2e)', () => {
  smoke(
    'invites a person to the team, and the link opens the offer',
    async () => {
      const email = testRun().address('invitee')
      const { link } = await invite(await operator(), email)

      await requestAs(undefined, 'auth', 'GET', 'invitations')
        .set('invitation-token', tokenOf(link))
        .expect(200)
    },
  )

  it('invites an address, sends the link again and withdraws it, the link of before no longer opening @backoffice.inviteMember:default @backoffice.listInvitations:default @backoffice.getInvitation:default @backoffice.resendInvitation:default @backoffice.revokeInvitation:default', async () => {
    const staff = await operator()
    const email = uniqueEmail()
    const created = await requestAs(
      staff,
      'backoffice',
      'POST',
      'invitations',
    )
      .send({
        ...inviteeOf(email),
        role_id: await shippedRole(staff, 'operator'),
      })
      .expect(201)
    const path = `invitations/${created.body.invitation_id}`
    const first = await offerLink({
      answer: created.body,
      email,
    })
    const link = new URL(first)

    expect(created.body).toMatchObject({
      ...inviteeOf(email),
      role: {
        key: 'operator',
      },
      status: 'pending',
    })
    expect(link.origin).toBe(new URL(siteOrigin(testTarget(), 'auth')).origin)
    expect(link.pathname.endsWith('/invitation')).toBe(true)
    expect(tokenOf(first)).not.toBe('')

    const listed = await requestAs(staff, 'backoffice', 'GET', 'invitations')
      .query({
// turystack:if invite_to_email
        search: `=${email}`,
// turystack:else
        search: `=${inviteeOf(email).phone}`,
// turystack:end
      })
      .expect(200)
    const read = await requestAs(staff, 'backoffice', 'GET', path).expect(200)

    expect(
      listed.body.data.map(
        (invitation: { invitation_id: string }) => invitation.invitation_id,
      ),
    ).toEqual([
      created.body.invitation_id,
    ])
    expect(read.body.can).toEqual({
      resend: {
        allowed: true,
        reason: null,
      },
      revoke: {
        allowed: true,
        reason: null,
      },
    })

    const resent = await requestAs(
      staff,
      'backoffice',
      'POST',
      `${path}:resend`,
    ).expect(200)
    const second = await offerLink({
      answer: resent.body,
      email,
      previous: first,
    })
    const open = (opened: string) =>
      requestAs(undefined, 'auth', 'GET', 'invitations').set(
        'invitation-token',
        tokenOf(opened),
      )

    await open(first).expect(401)
    await open(second).expect(200)

    const revoked = await requestAs(
      staff,
      'backoffice',
      'POST',
      `${path}:revoke`,
    ).expect(200)

    expect(revoked.body.status).toBe('revoked')
    await open(second).expect(401)
  })
// turystack:if invite_to_email && invite_to_phone

// turystack:if invite_send_choice
  it('invites a number in place of an address, and never both at once', async () => {
// turystack:else
  it('invites a number in place of an address, or both at once', async () => {
// turystack:end
    const staff = await operator()
    const email = uniqueEmail()
    const phone = uniquePhone()
    const roleId = await shippedRole(staff, 'operator')
    const invited = (contacts: Record<string, string>) =>
      requestAs(staff, 'backoffice', 'POST', 'invitations').send({
        ...contacts,
        role_id: roleId,
      })
// turystack:if invite_send_choice
    const refused = await invited({
      email,
      phone,
    }).expect(400)
// turystack:else
    const both = {
      email,
      phone: uniquePhone(),
    }
    const reached = await invited(both).expect(201)
// turystack:end
    const created = await invited({
      phone,
    }).expect(201)

// turystack:if invite_send_choice
    expect(refused.body.code).toBe('validation.invalid_payload')
// turystack:else
    expect(reached.body).toMatchObject(both)
// turystack:end
    expect(created.body).toMatchObject({
      email: null,
      phone,
      status: 'pending',
    })
  })
// turystack:end
})
