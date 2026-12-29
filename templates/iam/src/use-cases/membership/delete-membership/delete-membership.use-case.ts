// turystack:file-if company
import { Inject, Injectable } from '@nestjs/common'

import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  MEMBER_RELATIONS,
  type Membership,
  MembershipDeleted,
} from '@/entities/membership/index.js'
import type { DeleteMembershipInput, DeleteMembershipOptions } from '@/use-cases/membership/delete-membership/delete-membership.types.js'

@Injectable()
export class DeleteMembershipUseCase {
  constructor(
    @InjectRepository('iam_membership')
    private readonly membershipRepository: Repository<'iam_membership'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  @Transactional()
  async execute(input: DeleteMembershipInput, options: DeleteMembershipOptions): Promise<Membership> {
    await this.membershipRepository.findMany({ reader: options.reader,
      columns: {
        membership_id: true,
      },
      lock: 'update',
// turystack:if workspaces
      where: (fields, { and, eq, isNull }) =>
        and(
          eq(fields.organization_id, input.organization_id),
          isNull(fields.workspace_id),
        ),
// turystack:else
      where: (fields, { eq }) =>
        eq(fields.organization_id, input.organization_id),
// turystack:end
    })

    const membership = await this.membershipRepository.findFirstOrThrow(
      { reader: options.reader,
        where: (fields, { and, eq }) =>
          and(
            eq(fields.membership_id, input.membership_id),
            eq(fields.organization_id, input.organization_id),
          ),
        with: MEMBER_RELATIONS,
      },
      () => new iamExceptions.membershipNotFound(),
    )
    const membershipWithinReach = membership.isWithinReach(membership.role, input.actor)

    membership.checkIfCanRemove(membership.ownershipOf(membership), membershipWithinReach)

    const membershipDeleted = await this.membershipRepository.softDeleteById(
      membership.membership_id, { reader: options.reader },
    )

    this.publisherService.publish(MembershipDeleted, {
      ...membershipDeleted,
      identifier: eventIdentifier(membershipDeleted.membership_id, membershipDeleted.updated_at),
    })

    return membershipDeleted
  }
}
