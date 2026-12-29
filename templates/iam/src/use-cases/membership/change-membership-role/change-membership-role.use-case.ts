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
  Membership,
  MembershipRoleChanged,
} from '@/entities/membership/index.js'
import { Role } from '@/entities/role/index.js'
import type { ChangeMembershipRoleInput, ChangeMembershipRoleOptions } from '@/use-cases/membership/change-membership-role/change-membership-role.types.js'

@Injectable()
export class ChangeMembershipRoleUseCase {
  constructor(
    @InjectRepository('iam_membership')
    private readonly membershipRepository: Repository<'iam_membership'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  @Transactional()
  async execute(input: ChangeMembershipRoleInput, options: ChangeMembershipRoleOptions) {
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
    const newRoleWithinActor = Role.isWithin(input.role.keys, input.actor)
    const keepsOwner = Membership.holdsOrganization(input.role)

    membership.checkIfCanChangeRole(
      membership.ownershipOf(membership),
      membershipWithinReach && newRoleWithinActor,
      keepsOwner,
    )

    membership.changeRole(input.role.role_id)

    const membershipDirty = membership.isDirty()

    if (!membershipDirty) {
      return membership.describe(membership, input.actor)
    }

    const membershipChanges = membership.changes()
    const membershipRoleChanged = await this.membershipRepository.update(membership, { reader: options.reader })
    const membershipWithNewRole = await this.membershipRepository.findByIdOrThrow(
      membership.membership_id,
      () => new iamExceptions.membershipNotFound(),
      { reader: options.reader,
        with: MEMBER_RELATIONS,
      },
    )

    this.publisherService.publish(MembershipRoleChanged, {
      ...membershipRoleChanged,
      changes: membershipChanges,
      identifier: eventIdentifier(membershipRoleChanged.membership_id, membershipRoleChanged.updated_at),
    })

    return membershipWithNewRole.describe(membershipWithNewRole, input.actor)
  }
}
