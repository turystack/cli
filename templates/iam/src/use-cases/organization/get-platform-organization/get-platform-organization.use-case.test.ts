// turystack:file-if company
import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { generateId } from '@turystack/nestjs-database'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { describe, expect } from 'vitest'
import { iamTables } from '@/database.tables.js'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { GetPlatformOrganizationUseCase } from '@/use-cases/organization/get-platform-organization/index.js'

const SYSTEM = {
  reader: systemReader(),
}

describe('GetPlatformOrganizationUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetPlatformOrganizationUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
  })

  databaseTest('answers the organization with what an operator may do to it now', async () => {
    const acme = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: 'Acme',
      slug: 'acme',
      status: 'suspended',
    }, SYSTEM)

    await expect(
      database.get(GetPlatformOrganizationUseCase).execute({
        organization_id: acme.organization_id,
      }, SYSTEM),
    ).resolves.toMatchObject({
      can: {
        reinstate: {
          allowed: true,
          reason: null,
        },
        suspend: {
          allowed: false,
          reason: 'iam.organization_already_suspended',
        },
      },
      slug: 'acme',
      status: 'suspended',
    })
  })

  databaseTest('answers not found for an id no organization has', async () => {
    await expect(
      database.get(GetPlatformOrganizationUseCase).execute({
        organization_id: generateId('org'),
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.organizationNotFound)
  })
})
