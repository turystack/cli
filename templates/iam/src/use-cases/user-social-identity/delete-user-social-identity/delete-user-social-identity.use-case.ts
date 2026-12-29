// turystack:file-if sign_in_social
import { Inject, Injectable } from '@nestjs/common'

import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  type UserSocialIdentity,
  UserSocialIdentityDeleted,
} from '@/entities/user-social-identity/index.js'
import type {
  DeleteUserSocialIdentityInput,
  DeleteUserSocialIdentityOptions,
} from '@/use-cases/user-social-identity/delete-user-social-identity/delete-user-social-identity.types.js'

@Injectable()
export class DeleteUserSocialIdentityUseCase {
  constructor(
    @InjectRepository('iam_user_social_identity')
    private readonly userSocialIdentityRepository: Repository<'iam_user_social_identity'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  @Transactional()
  async execute(
    input: DeleteUserSocialIdentityInput,
    options: DeleteUserSocialIdentityOptions,
  ): Promise<UserSocialIdentity> {
    const userSocialIdentity = await this.userSocialIdentityRepository.findByIdOrThrow(
      input.user_social_identity_id,
      () =>
        new iamExceptions.socialIdentityNotFound({
          user_social_identity_id: input.user_social_identity_id,
        }),
      {
        reader: options.reader,
      },
    )
    const userSocialIdentityDeleted = await this.userSocialIdentityRepository.deleteById(
      userSocialIdentity.user_social_identity_id,
      {
        reader: options.reader,
      },
    )

    this.publisherService.publish(UserSocialIdentityDeleted, userSocialIdentityDeleted)

    return userSocialIdentityDeleted
  }
}
