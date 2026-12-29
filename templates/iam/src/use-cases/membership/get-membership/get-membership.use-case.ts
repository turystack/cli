// turystack:file-if company
import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { MEMBER_RELATIONS } from '@/entities/membership/index.js'
import type { GetMembershipInput, GetMembershipOptions } from '@/use-cases/membership/get-membership/get-membership.types.js'

@Injectable()
export class GetMembershipUseCase {
  constructor(
    @InjectRepository('iam_membership')
    private readonly membershipRepository: Repository<'iam_membership'>,
  ) {}

  async execute(input: GetMembershipInput, options: GetMembershipOptions) {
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

    return membership.describe(membership, input.actor)
  }
}
