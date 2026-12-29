// turystack:file-if company
import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { MEMBER_RELATIONS } from '@/entities/membership/index.js'
import type {
  ListUserDeletionBlockingInput,
  ListUserDeletionBlockingOptions,
} from '@/use-cases/membership/list-user-deletion-blocking/list-user-deletion-blocking.types.js'

// What holds the account: each organization it would leave with nobody to run it.
@Injectable()
export class ListUserDeletionBlockingUseCase {
  constructor(
    @InjectRepository('iam_membership')
    private readonly membershipRepository: Repository<'iam_membership'>,
  ) {}

  async execute(
    input: ListUserDeletionBlockingInput,
    options: ListUserDeletionBlockingOptions,
  ) {
    const memberships = await this.membershipRepository.findMany({
      reader: options.reader,
      where: (fields, { and, eq, related }) =>
        and(eq(fields.user_id, input.user_id), related.organization.some()),
      with: MEMBER_RELATIONS,
    })
    const ownerships = memberships
      .filter((membership) => membership.isLastOwner(membership.ownershipOf(membership)))
      .map((membership) => membership.ownershipOf(membership))

    return [
      {
        code: iamExceptions.lastOwner.code,
        count: ownerships.filter((ownership) => ownership.holds_owner).length,
      },
      {
        code: iamExceptions.lastOperator.code,
        count: ownerships.filter((ownership) => ownership.holds_operator).length,
      },
    ].filter((blocking) => blocking.count > 0)
  }
}
