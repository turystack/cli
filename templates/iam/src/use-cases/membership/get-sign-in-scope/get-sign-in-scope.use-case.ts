// turystack:file-if company
import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { Membership } from '@/entities/membership/index.js'
import type { Session } from '@/entities/session/index.js'
import type { GetSignInScopeInput, GetSignInScopeOptions } from '@/use-cases/membership/get-sign-in-scope/get-sign-in-scope.types.js'

@Injectable()
export class GetSignInScopeUseCase {
  constructor(
    @InjectRepository('iam_membership')
    private readonly membershipRepository: Repository<'iam_membership'>,
  ) {}

  async execute(input: GetSignInScopeInput, options: GetSignInScopeOptions): Promise<
// turystack:if workspaces
    Pick<Session, 'organization_id' | 'workspace_id'> & {
      choose: boolean
    }
// turystack:else
    Pick<Session, 'organization_id'> & {
      choose: boolean
    }
// turystack:end
  > {
    const kind = input.organization_kind
    const memberships =
      kind === null
        ? []
        : await this.membershipRepository.findMany({ reader: options.reader,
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
    const scopes = kind === null ? [] : Membership.scopesOf(memberships, kind)
    const [only] = scopes

    Membership.checkIfAdmits(scopes, kind)

    if (scopes.length !== 1 || !only) {
      return {
        choose: scopes.length > 1,
        organization_id: null,
// turystack:if workspaces
        workspace_id: null,
// turystack:end
      }
    }

    return {
      choose: false,
      organization_id: only.organization_id,
// turystack:if workspaces
      workspace_id: only.workspace_id,
// turystack:end
    }
  }
}
