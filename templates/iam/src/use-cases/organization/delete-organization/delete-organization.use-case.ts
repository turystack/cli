// turystack:file-if company
import { Inject, Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import {
  OrganizationDeleted,
} from '@/entities/organization/index.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import type { Organization } from '@/entities/organization/index.js'
import type { DeleteOrganizationInput, DeleteOrganizationOptions } from '@/use-cases/organization/delete-organization/delete-organization.types.js'

@Injectable()
export class DeleteOrganizationUseCase {
  constructor(
    @InjectRepository('iam_organization')
    private readonly organizationRepository: Repository<'iam_organization'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  async execute(input: DeleteOrganizationInput, options: DeleteOrganizationOptions): Promise<Organization> {
    const organization = await this.organizationRepository.findByIdOrThrow(
      input.organization_id,
      () =>
        new iamExceptions.organizationNotFound({
          organization_id: input.organization_id,
        }), { reader: options.reader },
    )

    const organizationDeleted = await this.organizationRepository.softDeleteById(
      organization.organization_id, { reader: options.reader },
    )

    this.publisherService.publish(OrganizationDeleted, {
      ...organizationDeleted,
      identifier: eventIdentifier(organizationDeleted.organization_id, organizationDeleted.updated_at),
    })

    return organizationDeleted
  }
}
