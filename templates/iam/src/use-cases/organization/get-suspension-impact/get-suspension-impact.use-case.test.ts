// turystack:file-if company
import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { generateId } from '@turystack/nestjs-database'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { describe, expect } from 'vitest'
import { iamTables } from '@/database.tables.js'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { SeedIam } from '@/support/iam.seed.js'
import { GetSuspensionImpactUseCase } from '@/use-cases/organization/get-suspension-impact/index.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}

describe('GetSuspensionImpactUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetSuspensionImpactUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase

  function organization(slug: string, status: 'active' | 'suspended' = 'active') {
    return database.repository('iam_organization').insert({
      kind: 'customer',
      name: slug,
      slug,
      status,
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
  })

  databaseTest('names the members who lose access until it is reinstated', async () => {
    const acme = await organization('acme')
    const role = await database.repository('iam_role').findFirstOrThrow(
      { ...SYSTEM,
        where: (fields, { and, eq, isNull }) =>
          and(eq(fields.key, 'member'), isNull(fields.organization_id)),
      },
      () => new Error('no shipped role member'),
    )

    for (const [name, status] of [
      ['Ana', 'active'],
      ['Bia', 'suspended'],
    ] as const) {
      const user = await database.repository('iam_user').insert({
        ...mockUserContacts(`${name.toLowerCase()}@acme.test`),
        name,
      }, SYSTEM)

      await database.repository('iam_membership').insert({
        organization_id: acme.organization_id,
        role_id: role.role_id,
        status,
        user_id: user.user_id,
// turystack:if workspaces
        workspace_id: null,
// turystack:end
      }, SYSTEM)
    }

    await expect(
      database.get(GetSuspensionImpactUseCase).execute({
        action: 'suspend',
        organization_id: acme.organization_id,
      }, SYSTEM),
    ).resolves.toEqual({
      action: 'suspend',
      blocking: [],
      impacted: [
        {
          count: 1,
          kind: 'membership',
          sample: [
            {
              id: expect.any(String),
              label: 'Ana',
            },
          ],
        },
      ],
      notice: null,
      reversible: true,
    })
  })

  databaseTest('says what blocks one already suspended, and not found for none', async () => {
    const acme = await organization('acme', 'suspended')
    const impact = database.get(GetSuspensionImpactUseCase)

    await expect(
      impact.execute({
        action: 'suspend',
        organization_id: acme.organization_id,
      }, SYSTEM),
    ).resolves.toMatchObject({
      blocking: [
        {
          code: 'iam.organization_already_suspended',
          count: 1,
        },
      ],
      impacted: [],
    })
    await expect(
      impact.execute({
        action: 'suspend',
        organization_id: generateId('org'),
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.organizationNotFound)
  })
})
