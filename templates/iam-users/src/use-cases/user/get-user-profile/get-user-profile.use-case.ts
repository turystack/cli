import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { Role } from '@/entities/role/index.js'
import type { GetUserProfileInput, GetUserProfileOptions } from '@/use-cases/user/get-user-profile/get-user-profile.types.js'

@Injectable()
export class GetUserProfileUseCase {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
  ) {}

  async execute(input: GetUserProfileInput, options: GetUserProfileOptions) {
    const user = await this.userRepository.findByIdOrThrow(
      input.user_id,
      () =>
        new iamExceptions.userNotFound({
          user_id: input.user_id,
        }),
      { reader: options.reader,
        with: {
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
          user_roles: {
            where: (fields, { eq }) => eq(fields.audience, input.audience),
            with: {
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
        },
      },
    )
    const role = user.user_roles[0]?.role ?? null

    return {
      permissions: Role.keysOf(role?.role_permissions ?? []),
      role: role
        ? {
            key: role.key,
            name: role.name,
            role_id: role.role_id,
          }
        : null,
      user: {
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
      },
    }
  }
}
