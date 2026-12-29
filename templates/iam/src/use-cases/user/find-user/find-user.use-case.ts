import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { User } from '@/entities/user/index.js'
import type { FindUserInput, FindUserOptions } from '@/use-cases/user/find-user/find-user.types.js'

@Injectable()
export class FindUserUseCase {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
  ) {}

  execute(input: FindUserInput, options: FindUserOptions): Promise<User | undefined> {
// turystack:if phone_proof
    const byIdentifier = 'identifier' in input

    if (byIdentifier) {
      const identifier = User.normalizeIdentifier(input.identifier)
// turystack:if email_proof
      const isEmail = User.isEmail(identifier)

      if (isEmail) {
        return this.findByEmail(identifier, options)
      }
// turystack:end

      return this.userRepository.findFirst({ reader: options.reader,
        where: (fields, { eq }) => eq(fields.phone, identifier),
      })
    }

// turystack:if email_proof
    const byEmail = 'email' in input

    if (byEmail) {
      return this.findByEmail(input.email, options)
    }

// turystack:end
    return this.userRepository.findById(input.user_id, { reader: options.reader })
  }
// turystack:if email_proof

  private findByEmail(email: string, options: FindUserOptions): Promise<User | undefined> {
    return this.userRepository.findFirst({ reader: options.reader,
// turystack:if email_verification && sign_up_phone_code
      // An address nobody proved says nothing about whose account it is.
// turystack:if contact_claim_by_either
      where: (fields, { and, eq, isNotNull, isNull, or }) =>
// turystack:else
      where: (fields, { and, eq, isNotNull }) =>
// turystack:end
        and(
          eq(fields.email, User.normalizeEmail(email)),
// turystack:if contact_claim_by_either
          or(isNotNull(fields.email_verified_at), isNull(fields.phone_verified_at)),
// turystack:else
          isNotNull(fields.email_verified_at),
// turystack:end
        ),
// turystack:else
      where: (fields, { eq }) =>
        eq(fields.email, User.normalizeEmail(email)),
// turystack:end
    })
  }
// turystack:end
// turystack:else
    const byEmail = 'email' in input

    if (byEmail) {
      return this.userRepository.findFirst({ reader: options.reader,
        where: (fields, { eq }) =>
          eq(fields.email, User.normalizeEmail(input.email)),
      })
    }

    return this.userRepository.findById(input.user_id, { reader: options.reader })
  }
// turystack:end
}
