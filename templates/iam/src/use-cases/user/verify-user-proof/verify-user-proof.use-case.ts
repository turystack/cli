import { Injectable } from '@nestjs/common'

import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import type { VerifyUserProofInput, VerifyUserProofOptions } from '@/use-cases/user/verify-user-proof/verify-user-proof.types.js'

// turystack:if sign_in_password
// Whether a sign-in proved a moment ago still stands: not once the password changed or was dropped, or the account was removed.
// turystack:else
// Whether a sign-in proved a moment ago still stands: not once the account was removed.
// turystack:end
@Injectable()
export class VerifyUserProofUseCase {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
  ) {}

  @Transactional()
  async execute(input: VerifyUserProofInput, options: VerifyUserProofOptions): Promise<void> {
// turystack:if sign_in_password
    // Held to the caller's commit: a password changed meanwhile waits, then finds the session opened and revokes it.
// turystack:else
    // Held to the caller's commit: an account removed meanwhile waits, then finds the session opened.
// turystack:end
// turystack:if sign_in_password
    const user = await this.userRepository.findByIdOrThrow(
// turystack:else
    await this.userRepository.findByIdOrThrow(
// turystack:end
      input.user_id,
      () => new iamExceptions.invalidCredentials(),
      { lock: 'update', reader: options.reader },
    )
// turystack:if sign_in_password

    user.checkIfProvedSince(input.password_changed_at)
// turystack:end
  }
}
