import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { Membership } from '@/entities/membership/index.js'
import type { GetMembershipScopeInput, GetMembershipScopeOptions } from '@/use-cases/membership/get-membership-scope/get-membership-scope.types.js'

// The scope asked for, held to an organization of this client the person belongs to.
@Injectable()
export class GetMembershipScopeUseCase {
  constructor(
    @InjectRepository('iam_membership')
    private readonly membershipRepository: Repository<'iam_membership'>,
  ) {}

  async execute(
    input: GetMembershipScopeInput, options: GetMembershipScopeOptions,
  ): Promise<Pick<Membership, 'organization_id'>> {
    const kind = input.organization_kind
    const memberships =
      kind === null
        ? []
        : await this.membershipRepository.findMany({ reader: options.reader,
            orderBy: (fields, { asc }) => asc(fields.created_at),
            where: (fields, { and, eq }) =>
              and(
                eq(fields.user_id, input.user_id),
                eq(fields.organization_id, input.organization_id),
              ),
            with: {
              organization: {
                columns: {
                  kind: true,
                  status: true,
                },
              },
            },
          })
    const [membership] =
      kind === null ? [] : Membership.scopesOf(memberships, kind)

    if (!membership) {
      throw new iamExceptions.outOfScope()
    }

    return {
      organization_id: membership.organization_id,
    }
  }
}
