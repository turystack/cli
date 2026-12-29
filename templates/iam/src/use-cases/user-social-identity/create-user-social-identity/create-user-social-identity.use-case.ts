// turystack:file-if email_proof && sign_in_social
import { Inject, Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import {
  UserSocialIdentity,
  UserSocialIdentityCreated,
} from '@/entities/user-social-identity/index.js'
import type { CreateUserSocialIdentityInput, CreateUserSocialIdentityOptions } from '@/use-cases/user-social-identity/create-user-social-identity/create-user-social-identity.types.js'

@Injectable()
export class CreateUserSocialIdentityUseCase {
  constructor(
    @InjectRepository('iam_user_social_identity')
    private readonly userSocialIdentityRepository: Repository<'iam_user_social_identity'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  async execute(input: CreateUserSocialIdentityInput, options: CreateUserSocialIdentityOptions) {
    const userSocialIdentityCreated = await this.userSocialIdentityRepository.insert(
      UserSocialIdentity.linkOf(input.user_id, input.profile), { reader: options.reader },
    )

    this.publisherService.publish(UserSocialIdentityCreated, userSocialIdentityCreated)

    return userSocialIdentityCreated
  }
}
