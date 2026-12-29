// turystack:file-if company
// turystack:if company_invite_only
import { randomUUID } from 'node:crypto'

// turystack:end
import { describe, expect, it } from 'vitest'

import {
// turystack:if company_invite_only
// turystack:if account_form
  authorize,
// turystack:end
// turystack:if account_form && sign_up_phone_code && invite_to_email || account_form && invitation_email_code && !invite_to_email
  codeSentTo,
// turystack:end
// turystack:end
// turystack:if notice_email && email_required
  noticeTo,
// turystack:end
// turystack:if company_invite_only
  inviteeOf,
// turystack:if account_form && phone_required && invite_to_email
  phoneOf,
// turystack:end
// turystack:end
  join,
// turystack:if company_invite_only
  offerToken,
// turystack:end
  operator,
  organizationOf,
// turystack:if company_invite_only
// turystack:if account_form && sign_in_password
  PASSWORD,
// turystack:end
// turystack:end
  requestAs,
  signUp,
// turystack:if company_invite_only
  uniqueEmail,
// turystack:end
} from '../../support/harness.js'

describe('backoffice organizations (e2e)', () => {
  it('finds a customer, closes it to who is already in, and gives the access back @backoffice.listOrganizations:default @backoffice.getOrganization:default @backoffice.listOrganizationMembers:default @backoffice.getOrganizationImpact:default @backoffice.suspendOrganization:default @backoffice.reinstateOrganization:default', async () => {
    const staff = await operator()
    const owner = await signUp()
    const organizationId = await organizationOf(owner)
    const path = `organizations/${organizationId}`

    await join(owner)

    const read = await requestAs(staff, 'backoffice', 'GET', path).expect(200)
    const listed = await requestAs(staff, 'backoffice', 'GET', 'organizations')
      .query({
        kind: 'customer',
        search: `=${read.body.slug}`,
      })
      .expect(200)
    const members = await requestAs(
      staff,
      'backoffice',
      'GET',
      `${path}/members`,
    ).expect(200)
    const impact = await requestAs(
      staff,
      'backoffice',
      'GET',
      `${path}/impact?action=suspend`,
    ).expect(200)

    expect(read.body).toMatchObject({
      kind: 'customer',
      name: expect.stringMatching(/^Acme /u),
      status: 'active',
    })
    expect(
      listed.body.data.map(
        (organization: { organization_id: string }) =>
          organization.organization_id,
      ),
    ).toEqual([
      organizationId,
    ])
    expect(members.body.meta.total_items).toBe(2)
    expect(impact.body).toMatchObject({
      blocking: [],
      impacted: [
        {
          count: 2,
          kind: 'membership',
        },
      ],
      reversible: true,
    })

    const suspended = await requestAs(
      staff,
      'backoffice',
      'POST',
      `${path}:suspend`,
    ).expect(200)

    expect(suspended.body.status).toBe('suspended')
    await requestAs(owner, 'console', 'GET', 'members').expect(403)
// turystack:if notice_email && email_required

    const notice = await noticeTo(owner.email, 'organizationSuspended')

    expect(notice?.subject).toContain(read.body.name)
// turystack:end

    const reinstated = await requestAs(
      staff,
      'backoffice',
      'POST',
      `${path}:reinstate`,
    ).expect(200)

    expect(reinstated.body.status).toBe('active')
    await requestAs(owner, 'console', 'GET', 'members').expect(200)
  })
// turystack:if company_invite_only

// turystack:if account_form
  it('creates an organization, and its first owner enters the console by the invitation @backoffice.createOrganization:default', async () => {
    const staff = await operator()
    const email = uniqueEmail()
    const name = `Acme ${randomUUID().slice(0, 8)}`
    const created = await requestAs(
      staff,
      'backoffice',
      'POST',
      'organizations',
    )
      .send({
        ...inviteeOf(email),
        name,
      })
      .expect(201)

    expect(created.body).toMatchObject({
      invitation: {
        ...inviteeOf(email),
        role: {
          key: 'owner',
        },
        status: 'pending',
      },
      kind: 'customer',
      name,
      status: 'active',
    })

    const token = await offerToken({
      answer: created.body.invitation,
      email,
    })
// turystack:if phone_required && invite_to_email
    const phone = phoneOf(email)
// turystack:end
    const flow = await authorize()
    const accepted = await requestAs(
      undefined,
      'auth',
      'POST',
      'invitation:accept',
    )
      .send({
// turystack:if invitation_email && !invite_to_email
        email,
// turystack:end
// turystack:if invitation_email_code && !invite_to_email
        email_code: await codeSentTo(email, 'sign_up', flow.transactionId),
// turystack:end
        name: 'Bia Souza',
// turystack:if sign_in_password
        password: PASSWORD,
// turystack:end
// turystack:if phone_required && invite_to_email
        phone,
// turystack:end
// turystack:if sign_up_phone_code && invite_to_email
        phone_code: await codeSentTo(phone, 'sign_up', flow.transactionId),
// turystack:end
        token,
        transaction_id: flow.transactionId,
      })
      .expect(200)
    const owner = {
      access_token: await flow.exchange(accepted.body.next_action.url),
    }
    const profile = await requestAs(
      owner,
      'console',
      'GET',
      'profile',
    ).expect(200)

    expect(profile.body).toMatchObject({
      organization: {
        organization_id: created.body.organization_id,
      },
      role: {
        key: 'owner',
      },
    })
    await requestAs(owner, 'console', 'GET', 'members').expect(200)

    // Someone belongs to it now: from here on it invites its own people.
    const refused = await requestAs(
      staff,
      'backoffice',
      'POST',
      `organizations/${created.body.organization_id}/invitations`,
    )
      .send({
        ...inviteeOf(uniqueEmail()),
      })
      .expect(409)

    expect(refused.body.code).toBe('iam.organization_has_owner')
  })
// turystack:else
  it('creates an organization, and the invitation reaches its first owner @backoffice.createOrganization:default', async () => {
    const staff = await operator()
    const email = uniqueEmail()
    const name = `Acme ${randomUUID().slice(0, 8)}`
    const created = await requestAs(
      staff,
      'backoffice',
      'POST',
      'organizations',
    )
      .send({
        ...inviteeOf(email),
        name,
      })
      .expect(201)
    const token = await offerToken({
      answer: created.body.invitation,
      email,
    })
    const offer = await requestAs(undefined, 'auth', 'GET', 'invitations')
      .set('invitation-token', token)
      .expect(200)

    expect(created.body.invitation.role.key).toBe('owner')
    expect(offer.body).toMatchObject({
// turystack:if invite_to_email
      email,
// turystack:else
      ...inviteeOf(email),
// turystack:end
      organization: {
        name,
      },
    })
  })
// turystack:end

  it('sends the first owner’s invitation again, withdraws it and invites another contact, never on the platform’s own team @backoffice.listOrganizationInvitations:default @backoffice.getOrganizationInvitation:default @backoffice.inviteFirstOwner:default @backoffice.resendOrganizationInvitation:default @backoffice.revokeOrganizationInvitation:default', async () => {
    const staff = await operator()
    const wrong = uniqueEmail()
    const right = uniqueEmail()
    const created = await requestAs(
      staff,
      'backoffice',
      'POST',
      'organizations',
    )
      .send({
        ...inviteeOf(wrong),
        name: `Acme ${randomUUID().slice(0, 8)}`,
      })
      .expect(201)
    const path = `organizations/${created.body.organization_id}/invitations`
    const first = `${path}/${created.body.invitation.invitation_id}`

    await requestAs(staff, 'backoffice', 'POST', `${first}:resend`).expect(200)

    const second = await requestAs(staff, 'backoffice', 'POST', path)
      .send({
        ...inviteeOf(right),
      })
      .expect(409)

    expect(second.body.code).toBe('iam.invitation_pending')

    const revoked = await requestAs(
      staff,
      'backoffice',
      'POST',
      `${first}:revoke`,
    ).expect(200)

    expect(revoked.body.status).toBe('revoked')

    const read = await requestAs(staff, 'backoffice', 'GET', first).expect(200)

    expect(read.body).toMatchObject({
      can: {
        resend: {
          allowed: false,
        },
        revoke: {
          allowed: false,
        },
      },
      ...inviteeOf(wrong),
      status: 'revoked',
    })

    await requestAs(staff, 'backoffice', 'POST', path)
      .send({
        ...inviteeOf(right),
      })
      .expect(201)

    const listed = await requestAs(staff, 'backoffice', 'GET', path).expect(200)

    expect(
      listed.body.data.map(
        (invitation: { __INVITED_CONTACT__: string; status: string }) => [
          invitation.__INVITED_CONTACT__,
          invitation.status,
        ],
      ),
    ).toEqual([
      [
        inviteeOf(right).__INVITED_CONTACT__,
        'pending',
      ],
      [
        inviteeOf(wrong).__INVITED_CONTACT__,
        'revoked',
      ],
    ])

    const platforms = await requestAs(
      staff,
      'backoffice',
      'GET',
      'organizations',
    )
      .query({
        kind: 'platform',
      })
      .expect(200)
    const platform = platforms.body.data[0].organization_id

    await requestAs(
      staff,
      'backoffice',
      'GET',
      `organizations/${platform}/invitations`,
    ).expect(403)
  })
// turystack:end
})
