import { beforeAll, describe, expect, it } from 'vitest'

import {
  apiClient,
  TestAudienceClient,
  type TestRunClient,
  testTarget,
  useTenant,
} from '@turystack/nestjs-testing/e2e'

import {
  authorize,
  inviteeOf,
  offerLink,
  ownerOf,
// turystack:if sign_in_password
  PASSWORD,
// turystack:end
  shippedRole,
  tokenOf,
} from '../support/harness.js'

describe('the test audience (e2e)', () => {
  const api = apiClient()
  let testAudienceClient: TestAudienceClient
  let run: TestRunClient

  beforeAll(async () => {
    const target = testTarget()

    testAudienceClient = new TestAudienceClient({
      apiKey: target.apiKey,
      apiUrl: target.apiUrl,
    })
    run = await testAudienceClient.openRun()
  })

  const tenant = useTenant(() => run)

  it('refuses a request without the stage key', async () => {
    const refused = await api.post('/api/v1/test/runs').expect(401)

    expect(refused.body.code).toBe('api_key.unauthorized')
  })

  it("creates the file's tenant through IAM, marked as a test tenant", async () => {
    await expect(
      run.readRow('iam_organization', tenant.organization_id),
    ).resolves.toMatchObject({
      is_test: true,
      name: `${run.runId}-test-audience`,
    })
    await expect(run.describe()).resolves.toMatchObject({
      rows: {
        iam_organization: 1,
        iam_user: 1,
      },
    })
  })

  it('removes, for good, what the run and the product created — then nothing is left, and a second cleanup removes nothing', async () => {
    const owner = await ownerOf(tenant)
    const invitee = run.address('invitee')

    const invited = await api
      .post('/api/v1/console/invitations')
      .set('Authorization', `Bearer ${owner.access_token}`)
      .send({
// turystack:if invite_to_email
        ...inviteeOf(invitee),
// turystack:else
        ...inviteeOf(invitee, run),
// turystack:end
        role_id: await shippedRole(owner, 'member'),
      })
      .expect(201)

    const token = tokenOf(
      await offerLink({
        answer: invited.body,
        email: invitee,
        run,
      }),
    )

    const report = await run.cleanup()
// turystack:if invite_email || invite_whatsapp
    const [inbox] = report.providers
    const purged = inbox?.status === 'purged' ? inbox.purged : 0
// turystack:end

    expect(report).toMatchObject({
      ledger_removed: true,
      providers: [
        {
          provider: 'test-inbox',
          // The notice of the owner's sign-in may have arrived too.
          purged: expect.any(Number),
          status: 'purged',
        },
      ],
      refused_organization_ids: [],
      tables: {
        iam_invitation: 1,
        iam_membership: 1,
        iam_organization: 1,
        iam_user: 1,
// turystack:if workspaces
        iam_workspace: 1,
// turystack:end
      },
    })
    expect(report.tables.iam_session).toBeGreaterThanOrEqual(1)
// turystack:if invite_email && invite_whatsapp
    expect(purged).toBeGreaterThanOrEqual(2)
// turystack:end
// turystack:if invite_email && !invite_whatsapp || !invite_email && invite_whatsapp
    expect(purged).toBeGreaterThanOrEqual(1)
// turystack:end

    const link = await api
      .get('/api/v1/auth/invitations')
      .set('invitation-token', token)
      .expect(401)

    expect(link.body.code).toBe('iam.invitation_not_acceptable')
// turystack:if sign_in_password
    await expect(
      ownerOf({
        email: tenant.email,
        owner_password: tenant.owner_password ?? PASSWORD,
      }),
    ).rejects.toThrow(/sign-in answered 4\d\d/u)
// turystack:else
    await expect(ownerOf(tenant)).rejects.toThrow(/answered 4\d\d/u)
// turystack:end
    await expect(run.cleanup()).resolves.toMatchObject({
      ledger_removed: true,
      tables: {},
    })
  })

  it('never hands a run the platform through its rows: a platform organization, or a platform role on its owner, answers 403 and writes nothing', async () => {
    const privilegeRun = await testAudienceClient.openRun()
    const owner = await privilegeRun.createTenant('privilege')
    const [operatorRole] = await privilegeRun.findRows<{
      role_id: string
    }>('iam_role', {
      kind: 'platform',
    })

    expect(operatorRole).toBeTruthy()

    const attempts = [
      () =>
        privilegeRun.seed('iam_organization', [
          {
            kind: 'platform',
            name: `${privilegeRun.runId}-backoffice`,
            slug: `${privilegeRun.runId}-backoffice`,
          },
        ]),
      () =>
        privilegeRun.seed('iam_membership', [
          {
            organization_id: owner.organization_id,
            role_id: operatorRole?.role_id,
            user_id: owner.user_id,
          },
        ]),
    ]

    for (const attempt of attempts) {
      const refused = await attempt().catch((error: unknown) => error)

      expect(refused).toMatchObject({
        body: {
          code: 'testing.out_of_run_scope',
        },
        status: 403,
      })
    }

    const memberships = await privilegeRun.findRows<{
      role_id: string
    }>('iam_membership', {
      user_id: owner.user_id,
    })

    expect(memberships.map((membership) => membership.role_id)).not.toContain(
      operatorRole?.role_id,
    )
    await expect(
      privilegeRun.findRows('iam_organization', {
        kind: 'platform',
      }),
    ).resolves.toEqual([])
    await privilegeRun.cleanup()
  })

  it('hands the run an operator of the platform, signed in through the backoffice, and the cleanup takes them back', async () => {
    const operatorRun = await testAudienceClient.openRun()
    const flow = await authorize('backoffice')
    const operator = await operatorRun.createOperator('operator', {
      transactionId: flow.transactionId,
    })

    expect(operator.email).toBe(operatorRun.address('operator'))
    expect(typeof operator.redirect_to).toBe('string')

    const accessToken = await flow.exchange(String(operator.redirect_to))
    const profile = await api
      .get('/api/v1/backoffice/profile')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200)

    expect(profile.body).toMatchObject({
      organization: {
        organization_id: operator.organization_id,
      },
      role: {
        key: 'operator',
      },
      user: {
// turystack:if email
        email: operator.email,
// turystack:end
        user_id: operator.user_id,
      },
    })

    const again = await authorize('backoffice')
    const same = await operatorRun.createOperator('operator', {
      transactionId: again.transactionId,
    })

    expect(same.user_id).toBe(operator.user_id)
    await again.exchange(String(same.redirect_to))

    const report = await operatorRun.cleanup()

    expect(report).toMatchObject({
      ledger_removed: true,
      refused_organization_ids: [],
      tables: {
        iam_membership: 1,
        iam_user: 1,
      },
    })
    expect(report.tables.iam_session).toBeGreaterThanOrEqual(2)
    expect(report.tables).not.toHaveProperty('iam_organization')
  })

  it('narrows an operator to the keys asked — a platform role of their own, taken back with them — and refuses other keys under the same label', async () => {
    const narrowedRun = await testAudienceClient.openRun()
    const flow = await authorize('backoffice')
    const operator = await narrowedRun.createOperator('reader', {
      keys: [
        'backoffice:user.read',
      ],
      transactionId: flow.transactionId,
    })

    expect(operator.keys).toEqual([
      'backoffice:user.read',
    ])

    const bearer = `Bearer ${await flow.exchange(String(operator.redirect_to))}`

    await api
      .get('/api/v1/backoffice/users')
      .query({
// turystack:if email_required
        search: `=${operator.email}`,
// turystack:else
        search: `=${operator.phone}`,
// turystack:end
      })
      .set('Authorization', bearer)
      .expect(200)
    await api
      .get('/api/v1/backoffice/organizations')
      .set('Authorization', bearer)
      .expect(403)

    const refusals = await Promise.all(
      [
        [
          'reader',
          'backoffice:organization.read',
        ],
        [
          'outside',
          'console:profile.read',
        ],
        [
          'unknown',
          'backoffice:nothing.here',
        ],
      ].map(([label, key]) =>
        narrowedRun
          .createOperator(String(label), {
            keys: [
              String(key),
            ],
          })
          .catch((error: unknown) => error),
      ),
    )

    expect(refusals).toEqual([
      expect.objectContaining({
        body: expect.objectContaining({
          code: 'testing.operator_keys_conflict',
        }),
        status: 409,
      }),
      expect.objectContaining({
        body: expect.objectContaining({
          code: 'testing.operator_key_outside_platform',
        }),
        status: 400,
      }),
      expect.objectContaining({
        body: expect.objectContaining({
          code: 'testing.operator_key_unknown',
        }),
        status: 400,
      }),
    ])

    const report = await narrowedRun.cleanup()

    expect(report).toMatchObject({
      ledger_removed: true,
      refused_organization_ids: [],
      tables: {
        iam_membership: 1,
        iam_role: 1,
        iam_role_permission: 1,
        iam_user: 1,
      },
    })
    expect(report.tables).not.toHaveProperty('iam_organization')
  })

  it("lets a browser send the run's headers to a product route", async () => {
    const target = testTarget()
    const origin = target.origins.console

    expect(origin).toBeTruthy()

    const preflight = await fetch(`${target.apiUrl}/api/v1/console/profile`, {
      headers: {
        'access-control-request-headers': 'x-api-key,x-locale,x-test-run-id',
        'access-control-request-method': 'GET',
        origin: String(origin),
      },
      method: 'OPTIONS',
    })

    expect(preflight.status).toBeLessThan(300)
    expect(preflight.headers.get('access-control-allow-origin')).toBe(origin)
    expect(
      preflight.headers
        .get('access-control-allow-headers')
        ?.toLowerCase()
        .split(',')
        .map((header) => header.trim()),
    ).toEqual(
      expect.arrayContaining([
        'x-api-key',
        'x-locale',
        'x-test-run-id',
      ]),
    )
  })
})
