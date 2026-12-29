// turystack:file-if company
import { Inject, Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import {
  MembershipCreated,
} from '@/entities/membership/index.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import type { Membership } from '@/entities/membership/index.js'
import type { CreateMembershipInput, CreateMembershipOptions } from '@/use-cases/membership/create-membership/create-membership.types.js'

@Injectable()
export class CreateMembershipUseCase {
  constructor(
    @InjectRepository('iam_membership')
    private readonly membershipRepository: Repository<'iam_membership'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  async execute(input: CreateMembershipInput, options: CreateMembershipOptions): Promise<Membership> {
    const member = await this.membershipRepository.exists({ reader: options.reader,
      where: (fields, { and, eq }) =>
        and(
          eq(fields.user_id, input.user_id),
          eq(fields.organization_id, input.organization_id),
        ),
    })

    if (member) {
      throw new iamExceptions.alreadyMember()
    }

    const membershipCreated = await this.membershipRepository.insert({
      organization_id: input.organization_id,
      role_id: input.role_id,
      status: 'active',
      user_id: input.user_id,
// turystack:if workspaces
      workspace_id: input.workspace_id ?? null,
// turystack:end
    }, { reader: options.reader })

    this.publisherService.publish(MembershipCreated, membershipCreated)

    return membershipCreated
  }
}
