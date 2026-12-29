// turystack:file-if company
import { Inject, Injectable } from '@nestjs/common'

import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import { OrganizationReinstated } from '@/entities/organization/index.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import type { ReinstateOrganizationInput, ReinstateOrganizationOptions } from '@/use-cases/organization/reinstate-organization/reinstate-organization.types.js'

@Injectable()
export class ReinstateOrganizationUseCase {
  constructor(
    @InjectRepository('iam_organization')
    private readonly organizationRepository: Repository<'iam_organization'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  @Transactional()
  async execute(input: ReinstateOrganizationInput, options: ReinstateOrganizationOptions) {
    const organization = await this.organizationRepository.findByIdOrThrow(
      input.organization_id,
      () =>
        new iamExceptions.organizationNotFound({
          organization_id: input.organization_id,
        }),
      { reader: options.reader,
        lock: 'update',
      },
    )

    organization.reinstate()

    const organizationReinstated = await this.organizationRepository.update(organization, { reader: options.reader })

    this.publisherService.publish(OrganizationReinstated, {
      ...organizationReinstated,
      identifier: eventIdentifier(organizationReinstated.organization_id, organizationReinstated.updated_at),
    })

    return organizationReinstated.describe()
  }
}
