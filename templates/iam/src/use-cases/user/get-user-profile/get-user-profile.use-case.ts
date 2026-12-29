// turystack:file-if workspaces
import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { omit } from '@turystack/utils'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { Membership } from '@/entities/membership/index.js'
import { Role } from '@/entities/role/index.js'
import type { GetUserProfileInput, GetUserProfileOptions } from '@/use-cases/user/get-user-profile/get-user-profile.types.js'

@Injectable()
export class GetUserProfileUseCase {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
  ) {}

  async execute(input: GetUserProfileInput, options: GetUserProfileOptions) {
    const organizationId = input.organization_id
    const sessionId = input.session_id
    const user = await this.userRepository.findByIdOrThrow(
      input.user_id,
      () =>
        new iamExceptions.userNotFound({
          user_id: input.user_id,
        }),
      { reader: options.reader,
        with: {
          memberships: {
            where: (fields, { eq, never }) =>
              organizationId === null
                ? never()
                : eq(fields.organization_id, organizationId),
            with: {
              organization: {
                columns: {
                  deleted_at: true,
                  name: true,
                  organization_id: true,
                  slug: true,
                  status: true,
                  workspace_mode: true,
                },
                with: {
                  workspaces: {
                    columns: {
                      is_default: true,
                      name: true,
                      slug: true,
                      workspace_id: true,
                    },
                  },
                },
              },
              role: {
                columns: {
                  key: true,
                  name: true,
                  role_id: true,
                },
                with: {
                  role_permissions: {
                    with: {
                      permission: {
                        columns: {
                          key: true,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          sessions: {
            columns: {
              workspace_id: true,
            },
            where: (fields, { eq, never }) =>
              sessionId === undefined
                ? never()
                : eq(fields.session_id, sessionId),
          },
// turystack:if sign_in_social
          social_identities: {
            columns: {
              created_at: true,
              provider: true,
              provider_email: true,
              user_social_identity_id: true,
            },
            orderBy: (fields, { asc }) => asc(fields.created_at),
          },
// turystack:end
        },
      },
    )
    const person = {
      avatar_url: user.avatar_url,
// turystack:if email
      email: user.email,
      email_verified: user.isEmailVerified(),
// turystack:end
// turystack:if sign_in_password
      has_password: user.hasPassword(),
// turystack:end
      locale: user.locale,
      name: user.name,
// turystack:if phone
      phone: user.phone,
      phone_verified: user.isPhoneVerified(),
// turystack:end
// turystack:if sign_in_social
      social_identities: user.describeSocialIdentities(user.social_identities),
// turystack:end
      time_zone: user.time_zone,
      user_id: user.user_id,
    }
    const workspaceId = user.sessions[0]?.workspace_id ?? null
    const held = user.memberships[0]?.organization
    const organization = held && !held.deleted_at ? held : undefined
    const role = Membership.actingIn(user.memberships, workspaceId)?.role ?? null

    // The organization the session acts for is gone: the session reads it as not found.
    if (organizationId !== null && !organization) {
      throw new iamExceptions.organizationNotFound({
        organization_id: organizationId,
      })
    }

    if (!organization) {
      return {
        organization: null,
        permissions: Role.ownAccountKeys('organization'),
        role: null,
        user: person,
        workspace_id: null,
        workspaces: [],
      }
    }

    const shown = omit(organization, ['deleted_at', 'workspaces'])

    return {
      organization: shown,
      permissions: role
        ? Role.keysOf(role.role_permissions)
        : Role.ownAccountKeys('organization'),
      role: role
        ? {
            key: role.key,
            name: role.name,
            role_id: role.role_id,
          }
        : null,
      user: person,
      workspace_id: workspaceId,
      workspaces: organization.workspaces,
    }
  }
}
