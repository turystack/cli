// turystack:file-if sign_in_social
import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

// turystack:if email_proof
import { User } from '@/entities/user/index.js'
// turystack:end
import type {
  FindSocialUserInput,
  FoundSocialUser, FindSocialUserOptions,
} from '@/use-cases/user/find-social-user/find-social-user.types.js'

@Injectable()
export class FindSocialUserUseCase {
  constructor(
// turystack:if email_proof
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
// turystack:end
    @InjectRepository('iam_user_social_identity')
    private readonly userSocialIdentityRepository: Repository<'iam_user_social_identity'>,
  ) {}

  async execute(
    profile: FindSocialUserInput, options: FindSocialUserOptions,
  ): Promise<FoundSocialUser | undefined> {
    const identity = await this.userSocialIdentityRepository.findFirst({ reader: options.reader,
      where: (fields, { and, eq }) =>
        and(
          eq(fields.provider, profile.provider),
          eq(fields.provider_user_id, profile.id),
        ),
      with: {
        user: true,
      },
    })

    if (identity?.user) {
      return {
        linkNeeded: false,
        user: identity.user,
      }
    }

    // Linked to an account since removed: the provider proves nobody here.
    if (identity) {
      throw new iamExceptions.invalidCredentials()
    }

// turystack:if email_proof
    const vouchedEmail = profile.email_verified ? profile.email : null

    if (vouchedEmail === null) {
      return undefined
    }

    const holder = await this.userRepository.findFirst({ reader: options.reader,
// turystack:if email_verification && sign_up_phone_code
// turystack:if contact_claim_by_either
      where: (fields, { and, eq, isNotNull, isNull, or }) =>
// turystack:else
      where: (fields, { and, eq, isNotNull }) =>
// turystack:end
        and(
          eq(fields.email, User.normalizeEmail(vouchedEmail)),
// turystack:if contact_claim_by_either
          or(isNotNull(fields.email_verified_at), isNull(fields.phone_verified_at)),
// turystack:else
          isNotNull(fields.email_verified_at),
// turystack:end
        ),
// turystack:else
      where: (fields, { eq }) =>
        eq(fields.email, User.normalizeEmail(vouchedEmail)),
// turystack:end
    })

    return holder
      ? {
          linkNeeded: true,
          user: holder,
        }
      : undefined
// turystack:else
    return undefined
// turystack:end
  }
}
