// turystack:file-if company
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { OAuthService } from '@turystack/nestjs-oauth'
import { fakeRepository } from '@turystack/nestjs-database/testing'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockOrganization } from '@/entities/organization/index.js'
import { VerifyOrganizationAdmissionUseCase } from '@/use-cases/organization/verify-organization-admission/index.js'

const SYSTEM = {
  reader: systemReader(),
}


vi.mock('__SCOPE__/oauth-clients', () => ({
  getClient: (id: string) =>
    (
      ({
        backoffice: {
          organizationKind: 'platform',
        },
        console: {
          organizationKind: 'customer',
        },
      }) as Record<
        string,
        {
          organizationKind: 'customer' | 'platform'
        }
      >
    )[id],
}))

const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'

function admitToOrganization(
  clientId: string,
  kind: 'customer' | 'platform' = 'customer',
) {
  const organizationRepository = fakeRepository<'iam_organization'>({
    findByIdOrThrow: mockOrganization({
      kind,
    }),
  })
  const oauthService = {
    readTransaction: vi.fn().mockResolvedValue({
      client_id: clientId,
    }),
  }

  return {
    admitToOrganization: new VerifyOrganizationAdmissionUseCase(
      organizationRepository,
      oauthService as unknown as OAuthService,
    ),
    oauthService,
    organizationRepository,
  }
}

describe('VerifyOrganizationAdmissionUseCase', () => {
  it('lets the console into a customer organization', async () => {
    const { admitToOrganization: admit, oauthService, organizationRepository } =
      admitToOrganization('console')

    await expect(
      admit.execute({
        organization_id: ORGANIZATION_ID,
        transaction_id: 'transaction-1',
      }, SYSTEM),
    ).resolves.toBeUndefined()
    expect(oauthService.readTransaction).toHaveBeenCalledWith('transaction-1')
    expect(
      vi.mocked(organizationRepository.findByIdOrThrow).mock.calls[0]?.[0],
    ).toBe(ORGANIZATION_ID)
  })

  it('lets the backoffice into the platform organization', async () => {
    const { admitToOrganization: admit } = admitToOrganization(
      'backoffice',
      'platform',
    )

    await expect(
      admit.execute({
        organization_id: ORGANIZATION_ID,
        transaction_id: 'transaction-1',
      }, SYSTEM),
    ).resolves.toBeUndefined()
  })

  it.each([
    [
      'backoffice',
      'customer',
    ],
    [
      'console',
      'platform',
    ],
    [
      'unknown',
      'customer',
    ],
  ] as const)('refuses the %s client into a %s organization', async (client, kind) => {
    const { admitToOrganization: admit } = admitToOrganization(client, kind)

    await expect(
      admit.execute({
        organization_id: ORGANIZATION_ID,
        transaction_id: 'transaction-1',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.organizationOutsideClient)
  })
})

describe('VerifyOrganizationAdmissionUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      VerifyOrganizationAdmissionUseCase,
      {
        provide: OAuthService,
        useValue: {
          readTransaction: vi.fn().mockResolvedValue({
            client_id: 'console',
          }),
        },
      },
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let verifyOrganizationAdmission: VerifyOrganizationAdmissionUseCase

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    verifyOrganizationAdmission = database.get(VerifyOrganizationAdmissionUseCase)
  })

  databaseTest('admits the console into a stored customer organization, never a platform one', async () => {
    const acme = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: 'Acme',
      slug: 'acme',
    }, SYSTEM)
    const platform = await database.repository('iam_organization').insert({
      kind: 'platform',
      name: 'Operations',
      slug: 'operations',
    }, SYSTEM)

    await expect(
      verifyOrganizationAdmission.execute({
        organization_id: acme.organization_id,
        transaction_id: 'transaction-1',
      }, SYSTEM),
    ).resolves.toBeUndefined()
    await expect(
      verifyOrganizationAdmission.execute({
        organization_id: platform.organization_id,
        transaction_id: 'transaction-1',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.organizationOutsideClient)
  })

  databaseTest('answers not found for a removed organization', async () => {
    const acme = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: 'Acme',
      slug: 'acme',
    }, SYSTEM)

    await database.repository('iam_organization').softDeleteById(acme.organization_id, SYSTEM)

    await expect(
      verifyOrganizationAdmission.execute({
        organization_id: acme.organization_id,
        transaction_id: 'transaction-1',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.organizationNotFound)
  })
})
