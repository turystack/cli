// turystack:file-if sign_in_social
import { Injectable } from '@nestjs/common'

import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import type {
  VerifySocialIdentityUnlinkInput,
  VerifySocialIdentityUnlinkOptions,
} from '@/use-cases/user/verify-social-identity-unlink/verify-social-identity-unlink.types.js'

// Whether a provider linked to the person may go, the account keeping another way in.
@Injectable()
export class VerifySocialIdentityUnlinkUseCase {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
  ) {}

  @Transactional()
  async execute(
    input: VerifySocialIdentityUnlinkInput,
    options: VerifySocialIdentityUnlinkOptions,
  ): Promise<void> {
    // Two providers unlinked at once would each count the other as the way in that stays.
    const user = await this.userRepository.findByIdOrThrow(
      input.user_id,
      () =>
        new iamExceptions.userNotFound({
          user_id: input.user_id,
        }),
      {
        lock: 'update',
        reader: options.reader,
        with: {
          social_identities: {
            columns: {
              user_social_identity_id: true,
            },
          },
        },
      },
    )
    const isLinked = user.social_identities.some(
      (identity) =>
        identity.user_social_identity_id === input.user_social_identity_id,
    )

    if (!isLinked) {
      throw new iamExceptions.socialIdentityNotFound({
        user_social_identity_id: input.user_social_identity_id,
      })
    }

    user.checkIfCanUnlinkSocialIdentity(user.social_identities.length)
  }
}
