// turystack:file-if company && open_sign_up && sign_in_social
import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { Membership } from '@/entities/membership/index.js'
import type { ListCustomerMembershipsByUserIdInput, ListCustomerMembershipsByUserIdOptions } from '@/use-cases/membership/list-customer-memberships-by-user-id/list-customer-memberships-by-user-id.types.js'

@Injectable()
export class ListCustomerMembershipsByUserIdUseCase {
  constructor(
    @InjectRepository('iam_membership')
    private readonly membershipRepository: Repository<'iam_membership'>,
  ) {}

  async execute(input: ListCustomerMembershipsByUserIdInput, options: ListCustomerMembershipsByUserIdOptions): Promise<Membership[]> {
    const memberships = await this.membershipRepository.findMany({ reader: options.reader,
      orderBy: (fields, { asc }) => asc(fields.created_at),
      where: (fields, { eq }) => eq(fields.user_id, input.user_id),
      with: {
        organization: {
          columns: {
            kind: true,
            status: true,
          },
        },
      },
    })

    return Membership.scopesOf(memberships, 'customer')
  }
}
