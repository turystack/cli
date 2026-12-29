// turystack:file-if company
import { Inject, Injectable } from '@nestjs/common'

import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'
// turystack:if notice_email
import { NotificationService } from '@turystack/nestjs-notifications'
// turystack:end

import { OrganizationSuspended } from '@/entities/organization/index.js'
import { iamExceptions } from '@/support/iam.exceptions.js'
// turystack:if notice_email
import { organizationSuspendedTopic } from '@/notifications/organization-suspended.topic.js'
// turystack:end

import type { SuspendOrganizationInput, SuspendOrganizationOptions } from '@/use-cases/organization/suspend-organization/suspend-organization.types.js'

@Injectable()
export class SuspendOrganizationUseCase {
  constructor(
    @InjectRepository('iam_organization')
    private readonly organizationRepository: Repository<'iam_organization'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
// turystack:if notice_email
    @Inject(NotificationService)
    private readonly notificationService: NotificationService,
// turystack:end
  ) {}

  @Transactional()
  async execute(input: SuspendOrganizationInput, options: SuspendOrganizationOptions) {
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

    organization.suspend()

    const organizationSuspended = await this.organizationRepository.update(organization, { reader: options.reader })

    const identifier = eventIdentifier(organizationSuspended.organization_id, organizationSuspended.updated_at)

    this.publisherService.publish(OrganizationSuspended, {
      ...organizationSuspended,
      identifier,
    })
// turystack:if notice_email

    this.notificationService.send(organizationSuspendedTopic, {
      identifier,
      organization_id: organizationSuspended.organization_id,
      payload: {
        organization_name: organizationSuspended.name,
      },
    })
// turystack:end

    return organizationSuspended.describe()
  }
}
