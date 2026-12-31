// turystack:file-if company && open_sign_up && sign_in_social
import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import type { Membership } from '@/entities/membership/index.js'
import type { ListMembershipsByUserIdInput, ListMembershipsByUserIdOptions } from '@/use-cases/membership/list-memberships-by-user-id/list-memberships-by-user-id.types.js'

@Injectable()
export class ListMembershipsByUserIdUseCase {
  constructor(
    @InjectRepository('iam_membership')
    private readonly membershipRepository: Repository<'iam_membership'>,
  ) {}

  // Of any organization, in any state: what the person belongs to, not where they may act.
  execute(input: ListMembershipsByUserIdInput, options: ListMembershipsByUserIdOptions): Promise<Membership[]> {
    return this.membershipRepository.findMany({ reader: options.reader,
      orderBy: (fields, { asc }) => asc(fields.created_at),
      where: (fields, { eq }) => eq(fields.user_id, input.user_id),
    })
  }
}
