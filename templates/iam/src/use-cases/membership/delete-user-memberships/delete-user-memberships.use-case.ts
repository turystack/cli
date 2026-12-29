// turystack:file-if company
import { Inject, Injectable } from '@nestjs/common'

import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import {
  MEMBER_RELATIONS,
  type Membership,
  MembershipDeleted,
} from '@/entities/membership/index.js'
import type {
  DeleteUserMembershipsInput,
  DeleteUserMembershipsOptions,
} from '@/use-cases/membership/delete-user-memberships/delete-user-memberships.types.js'

// Takes a person out of every organization, as long as each keeps someone to run it.
@Injectable()
export class DeleteUserMembershipsUseCase {
  constructor(
    @InjectRepository('iam_membership')
    private readonly membershipRepository: Repository<'iam_membership'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  @Transactional()
  async execute(
    input: DeleteUserMembershipsInput,
    options: DeleteUserMembershipsOptions,
  ): Promise<Membership[]> {
    // Two owners leaving at once would each count the other as the one who stays.
    await this.membershipRepository.findMany({
      columns: {
        membership_id: true,
      },
      lock: 'update',
      reader: options.reader,
      where: (_fields, { related }) =>
        related.organization.some((_organization, { related }) =>
          related.memberships.some((membership, { eq }) =>
            eq(membership.user_id, input.user_id),
          ),
        ),
    })

    const memberships = await this.membershipRepository.findMany({
      reader: options.reader,
      where: (fields, { and, eq, related }) =>
        and(eq(fields.user_id, input.user_id), related.organization.some()),
      with: MEMBER_RELATIONS,
    })

    for (const membership of memberships) {
      membership.checkIfNotLastOwner(membership.ownershipOf(membership))
    }

    const membershipsDeleted = await this.membershipRepository.softDeleteMany({
      reader: options.reader,
      where: (fields, { eq }) => eq(fields.user_id, input.user_id),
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
