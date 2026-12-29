// turystack:file-if company
import { ContextModule, systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { trackEntity } from '@turystack/entity'
import { fakeRepository } from '@turystack/nestjs-database/testing'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
// turystack:if notice_email
import { NotificationService } from '@turystack/nestjs-notifications'
// turystack:end
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { iamTables } from '@/database.tables.js'
import {
  mockOrganization,
  type Organization,
  OrganizationSuspended,
} from '@/entities/organization/index.js'
// turystack:if notice_email
import { organizationSuspendedTopic } from '@/notifications/organization-suspended.topic.js'
// turystack:end
import { iamExceptions } from '@/support/iam.exceptions.js'
import { SuspendOrganizationUseCase } from '@/use-cases/organization/suspend-organization/index.js'

const SYSTEM = {
  reader: systemReader(),
}

const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'

const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

// turystack:if notice_email
const notificationService = {
  send: vi.fn(),
} as unknown as NotificationService

// turystack:end
function suspendOrganization(organization: Organization) {
  const organizationRepository = fakeRepository<'iam_organization'>({
    findByIdOrThrow: trackEntity(organization),
    update: vi.fn(async (saved: Organization) => saved),
  })

  return {
    organizationRepository,
    suspendOrganization: new SuspendOrganizationUseCase(
      organizationRepository,
      publisherService,
// turystack:if notice_email
      notificationService,
// turystack:end
    ),
  }
}

describe('SuspendOrganizationUseCase', () => {
  beforeEach(() => {
    vi.mocked(publisherService.publish).mockClear()
// turystack:if notice_email
    vi.mocked(notificationService.send).mockClear()
// turystack:end
  })

  it('writes the status on the locked row and announces it, one fact per write', async () => {
    const { organizationRepository, suspendOrganization: suspend } =
      suspendOrganization(
        mockOrganization({
          status: 'active',
        }),
      )

    const answered = await suspend.execute({
      organization_id: ORGANIZATION_ID,
    }, SYSTEM)
    const [id, notFound, options] =
      vi.mocked(organizationRepository.findByIdOrThrow).mock.calls[0] ?? []

    expect(answered.status).toBe('suspended')
    expect(options?.lock).toBe('update')
    expect(id).toBe(ORGANIZATION_ID)
    expect((notFound as () => Error)()).toBeInstanceOf(
      iamExceptions.organizationNotFound,
    )
    expect(publisherService.publish).toHaveBeenCalledWith(
      OrganizationSuspended,
      expect.objectContaining({
        identifier: 'org_00UTbS6uO030GzsnP45TGzmy#2026-08-12T10:00:00.000Z',
        status: 'suspended',
      }),
    )
// turystack:if notice_email
    expect(notificationService.send).toHaveBeenCalledExactlyOnceWith(
      organizationSuspendedTopic,
      {
        identifier: 'org_00UTbS6uO030GzsnP45TGzmy#2026-08-12T10:00:00.000Z',
        organization_id: ORGANIZATION_ID,
        payload: {
          organization_name: mockOrganization().name,
        },
      },
    )
// turystack:end
  })

  it('refuses one already there, and writes and announces nothing', async () => {
    const { organizationRepository, suspendOrganization: suspend } =
      suspendOrganization(
        mockOrganization({
          status: 'suspended',
        }),
      )

    await expect(
      suspend.execute({
        organization_id: ORGANIZATION_ID,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.organizationAlreadySuspended)
    expect(organizationRepository.update).not.toHaveBeenCalled()
    expect(publisherService.publish).not.toHaveBeenCalled()
// turystack:if notice_email
    expect(notificationService.send).not.toHaveBeenCalled()
// turystack:end
  })
})

describe('SuspendOrganizationUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      SuspendOrganizationUseCase,
// turystack:if notice_email
      {
        provide: NotificationService,
        useValue: notificationService,
      },
// turystack:end
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
  })

  databaseTest('keeps the new status on the row', async () => {
    const acme = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: 'Acme',
      slug: 'acme',
      status: 'active',
    }, SYSTEM)

    await database.get(SuspendOrganizationUseCase).execute({
      organization_id: acme.organization_id,
    }, SYSTEM)

    const stored = await database
      .repository('iam_organization')
      .findById(acme.organization_id, SYSTEM)

    expect(stored?.status).toBe('suspended')
  })
})
