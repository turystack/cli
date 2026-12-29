// turystack:file-if company_invite_only
import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { fakeRepository } from '@turystack/nestjs-database/testing'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { describe, expect, it } from 'vitest'

import { iamTables } from '@/database.tables.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockOrganization } from '@/entities/organization/index.js'
import { GetCustomerOrganizationUseCase } from '@/use-cases/organization/get-customer-organization/index.js'

const SYSTEM = {
  reader: systemReader(),
}

describe('GetCustomerOrganizationUseCase', () => {
  it('answers a customer organization', async () => {
    const organization = mockOrganization()
    const getCustomerOrganization = new GetCustomerOrganizationUseCase(
      fakeRepository<'iam_organization'>({
        findByIdOrThrow: organization,
      }),
    )

    await expect(
      getCustomerOrganization.execute({
        organization_id: organization.organization_id,
      }, SYSTEM),
    ).resolves.toBe(organization)
  })

  it('refuses the organization of the platform', async () => {
    const platform = mockOrganization({
      kind: 'platform',
    })
    const getCustomerOrganization = new GetCustomerOrganizationUseCase(
      fakeRepository<'iam_organization'>({
        findByIdOrThrow: platform,
      }),
    )

    await expect(
      getCustomerOrganization.execute({
        organization_id: platform.organization_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.organizationOutsideClient)
  })
})

describe('GetCustomerOrganizationUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetCustomerOrganizationUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let getCustomerOrganization: GetCustomerOrganizationUseCase

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    getCustomerOrganization = database.get(GetCustomerOrganizationUseCase)
  })

  databaseTest('reads the stored customer, and not found once it is removed', async () => {
    const acme = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: 'Acme',
      slug: 'acme',
    }, SYSTEM)
    const input = {
      organization_id: acme.organization_id,
    }

    await expect(
      getCustomerOrganization.execute(input, SYSTEM),
    ).resolves.toMatchObject({
      name: 'Acme',
    })

    await database.repository('iam_organization').softDeleteById(acme.organization_id, SYSTEM)

    await expect(
      getCustomerOrganization.execute(input, SYSTEM),
    ).rejects.toThrow(iamExceptions.organizationNotFound)
  })
})
