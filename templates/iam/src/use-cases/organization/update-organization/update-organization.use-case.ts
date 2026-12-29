// turystack:file-if company
import { Inject, Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'
import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import {
  OrganizationUpdated,
} from '@/entities/organization/index.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import type { Organization } from '@/entities/organization/index.js'
import type { UpdateOrganizationInput, UpdateOrganizationOptions } from '@/use-cases/organization/update-organization/update-organization.types.js'

@Injectable()
export class UpdateOrganizationUseCase {
  constructor(
    @InjectRepository('iam_organization')
    private readonly organizationRepository: Repository<'iam_organization'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  @Transactional()
  async execute(input: UpdateOrganizationInput, options: UpdateOrganizationOptions): Promise<Organization> {
    const organization = await this.organizationRepository.findByIdOrThrow(
      input.organization_id,
      () =>
        new iamExceptions.organizationNotFound({
          organization_id: input.organization_id,
        }),
      { reader: options.reader,
// turystack:if workspaces
        with: {
          workspaces: {
            columns: {
              workspace_id: true,
            },
          },
        },
// turystack:end
      },
    )

    const slug = input.slug

    if (slug !== undefined && slug !== organization.slug) {
      // The slug is one for the whole product: the team’s reader would see only its own.
      const slugTaken = await this.organizationRepository.exists({ reader: systemReader(),
        where: (fields, { eq }) => eq(fields.slug, slug),
        withDeleted: true,
      })

      if (slugTaken) {
        throw new iamExceptions.slugTaken()
      }
    }

// turystack:if workspaces
    if (input.workspace_mode !== undefined) {
      organization.checkIfCanUseMode(
        input.workspace_mode,
        organization.workspaces.length,
      )
    }

// turystack:end
    organization.edit({
      name: input.name,
      slug,
// turystack:if workspaces
      workspace_mode: input.workspace_mode,
// turystack:end
    })

    const organizationDirty = organization.isDirty()

    if (!organizationDirty) {
      return organization
    }

    const organizationChanges = organization.changes()
    const organizationUpdated = await this.organizationRepository.update(organization, { reader: options.reader })

    this.publisherService.publish(OrganizationUpdated, {
      ...organizationUpdated,
      changes: organizationChanges,
      identifier: eventIdentifier(organizationUpdated.organization_id, organizationUpdated.updated_at),
    })

    return organizationUpdated
  }
}
