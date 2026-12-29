// turystack:if sign_in_password
import { randomBytes } from 'node:crypto'

// turystack:end
import { Inject, Injectable } from '@nestjs/common'

import type {
  TestPerson,
  TestTenantFactory,
  TestTenantRequest,
} from '@turystack/nestjs-testing'
import { isId } from '@turystack/fields'
// turystack:if !sign_in_password
import type { PrefixedId } from '@turystack/fields'
// turystack:end
import { systemReader } from '@turystack/nestjs-context'

import {
  CreateUserRoleUseCase,
  CreateUserUseCase,
  CUSTOMER_ROLE_KEY,
  GetShippedRoleUseCase,
// turystack:if !sign_in_password
  CompleteSignInOrchestrator,
  FindUserUseCase,
// turystack:end
} from '__SCOPE__/iam'

import { baseLocale } from '@/i18n/index.js'

/**
 * How the test audience creates a customer: the IAM use-cases that open one,
 * so the person is born the way a customer is — no rule skipped; the
 * repository marks every row `is_test`.
// turystack:if sign_in_password
 * Their password is random and answered once, as `owner_password`: a field
 * named `password` never leaves the API.
// turystack:else
 * Given an authorization in progress, the person signs in to it: asked
 * again by the same address, it is the same person's next session.
// turystack:end
 */
@Injectable()
export class IamTestTenantFactory implements TestTenantFactory {
  constructor(
    @Inject(CreateUserUseCase)
    private readonly createUserUseCase: CreateUserUseCase,
    @Inject(GetShippedRoleUseCase)
    private readonly getShippedRoleUseCase: GetShippedRoleUseCase,
    @Inject(CreateUserRoleUseCase)
    private readonly createUserRoleUseCase: CreateUserRoleUseCase,
// turystack:if !sign_in_password
    @Inject(FindUserUseCase)
    private readonly findUserUseCase: FindUserUseCase,
    @Inject(CompleteSignInOrchestrator)
    private readonly completeSignInOrchestrator: CompleteSignInOrchestrator,
// turystack:end
  ) {}

  async create(request: TestTenantRequest): Promise<TestPerson> {
    const reader = systemReader()
// turystack:if sign_in_password
    const password = randomBytes(24).toString('base64url')
// turystack:end
// turystack:if !sign_in_password
    const found = await this.findUserUseCase.execute({
// turystack:if email_proof
      email: request.email,
// turystack:else
      identifier: request.phone,
// turystack:end
    }, { reader })

    // Asked again by the same address, the person signs in again and nothing is created.
    if (found) {
      return {
        email: request.email,
// turystack:if phone_required
        phone: request.phone,
// turystack:end
        ...(await this.completionOf(found.user_id, request)),
        user_id: found.user_id,
      }
    }

// turystack:end
    const person = await this.createUserUseCase.execute({
// turystack:if email && account_form
      email: request.email,
// turystack:end
// turystack:if email_verification && sign_up_phone_code || email_required && account_form && !sign_in_password || email_required && account_form && !open_sign_up
      email_verified: true,
// turystack:end
      locale: baseLocale,
// turystack:if account_form
      name: 'Test Customer',
// turystack:else
      social_identity: {
        email: request.email,
        email_verified: true,
        id: request.email,
        name: 'Test Customer',
        provider: '__SOCIAL_PROVIDER__',
      },
// turystack:end
// turystack:if sign_in_password
      password,
// turystack:end
// turystack:if phone_required
      phone: request.phone,
// turystack:end
    }, { reader })
    const roleId = request.attributes?.role_id
    // A run hands a role of its own to hold a customer who may do less.
    const role = isId(roleId, 'rol')
      ? {
          audience: 'customer' as const,
          role_id: roleId,
        }
      : await this.getShippedRoleUseCase.execute({
          key: CUSTOMER_ROLE_KEY,
        }, { reader })

    await this.createUserRoleUseCase.execute({
      role,
      user_id: person.user_id,
    }, { reader })

    return {
// turystack:if email_required
      email: person.email,
// turystack:else
      email: request.email,
// turystack:end
// turystack:if phone_required
      phone: person.phone,
// turystack:end
// turystack:if sign_in_password
      owner_password: password,
// turystack:else
      ...(await this.completionOf(person.user_id, request)),
// turystack:end
      user_id: person.user_id,
    }
  }
// turystack:if !sign_in_password

  /** What the person's sign-in answers: where a site goes, or the tokens of an app. */
  private async completionOf(
    userId: PrefixedId<'usr'>,
    request: TestTenantRequest,
  ): Promise<Partial<Pick<TestPerson, 'next_action' | 'redirect_to'>>> {
    if (request.transaction_id === undefined) {
      return {}
    }

    const completion = await this.completeSignInOrchestrator.execute({
      method: '__SESSION_METHOD__',
      transaction_id: request.transaction_id,
      user_id: userId,
    })

    return completion.type === 'redirect'
      ? {
          redirect_to: completion.url,
        }
      : {
          next_action: completion,
        }
  }
// turystack:end
}
