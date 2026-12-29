// turystack:file-if company
import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import type { Membership } from '@/entities/membership/index.js'
import type { FindMembershipInput, FindMembershipOptions } from '@/use-cases/membership/find-membership/find-membership.types.js'

@Injectable()
export class FindMembershipUseCase {
  constructor(
    @InjectRepository('iam_membership')
    private readonly membershipRepository: Repository<'iam_membership'>,
  ) {}

  execute(input: FindMembershipInput, options: FindMembershipOptions): Promise<Membership | undefined> {
    return this.membershipRepository.findFirst({ reader: options.reader,
      where: (fields, { and, eq }) =>
        and(
          eq(fields.user_id, input.user_id),
          eq(fields.organization_id, input.organization_id),
        ),
    })
  }
}
