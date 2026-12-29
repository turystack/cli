// turystack:file-if workspaces
import { Inject, Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import {
  type Membership,
  MembershipDeleted,
} from '@/entities/membership/index.js'
import type { DeleteWorkspaceMembershipsInput, DeleteWorkspaceMembershipsOptions } from '@/use-cases/membership/delete-workspace-memberships/delete-workspace-memberships.types.js'

@Injectable()
export class DeleteWorkspaceMembershipsUseCase {
  constructor(
    @InjectRepository('iam_membership')
    private readonly membershipRepository: Repository<'iam_membership'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  async execute(input: DeleteWorkspaceMembershipsInput, options: DeleteWorkspaceMembershipsOptions): Promise<Membership[]> {
    const membershipsDeleted = await this.membershipRepository.softDeleteMany({ reader: options.reader,
      where: (fields, { eq }) => eq(fields.workspace_id, input.workspace_id),
    })

    for (const membership of membershipsDeleted) {
      this.publisherService.publish(MembershipDeleted, {
        ...membership,
        identifier: eventIdentifier(membership.membership_id, membership.updated_at),
      })
    }

    return membershipsDeleted
  }
}
