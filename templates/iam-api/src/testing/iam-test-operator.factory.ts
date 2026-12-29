// turystack:if sign_in_password
import { randomBytes } from 'node:crypto'

// turystack:end
import { Inject, Injectable } from '@nestjs/common'

import type {
  TestOperator,
  TestOperatorCatalogue,
  TestOperatorFactory,
  TestOperatorRequest,
} from '@turystack/nestjs-testing'
import { systemReader } from '@turystack/nestjs-context'

import {
  CreatePlatformRoleUseCase,
  CompleteSignInOrchestrator,
  CreateMembershipUseCase,
  FindMembershipUseCase,
  ListPermissionsByKeysUseCase,
  FindUserUseCase,
  GetOrganizationUseCase,
  GetRoleKeysUseCase,
  GetShippedRoleUseCase,
  OPERATOR_ROLE_KEY,
  PERMISSION_KEYS,
  type PermissionKey,
  PLATFORM_ORGANIZATION_SLUG,
  PLATFORM_PERMISSION_KEYS,
  CreateUserUseCase,
} from '__SCOPE__/iam'

import { baseLocale } from '@/i18n/index.js'

/**
 * How the test audience hands a run a platform operator: the person at the
 * run's address, registered the way an account is, joined to the platform the
 * seed wrote with the operator role, and — given an authorization in
 * progress — signed in to it as they would have. The same address is
 * the same operator: asked again, the factory completes another
 * authorization for the person it made the first time.
// turystack:if sign_in_password
 * The password is random and answered once, the first time, as
 * `operator_password`.
// turystack:end
 *
 * Given `keys` (checked by the test audience against `catalogue`), the
 * person joins instead with a platform role of their own granting exactly
 * those, written in the run with them as its author — so the cleanup takes
 * the role and its grants with them — and `keys` answers what their role
 * grants. Asked again, the factory answers the keys the person holds and
 * never changes their role: the test audience refuses other keys (409).
 */
@Injectable()
export class IamTestOperatorFactory implements TestOperatorFactory {
  readonly catalogue: TestOperatorCatalogue = {
    keys: PERMISSION_KEYS,
    platformKeys: PLATFORM_PERMISSION_KEYS,
  }

  constructor(
    @Inject(GetOrganizationUseCase)
    private readonly getOrganizationUseCase: GetOrganizationUseCase,
    @Inject(FindUserUseCase)
    private readonly findUserUseCase: FindUserUseCase,
    @Inject(CreateUserUseCase)
    private readonly createUserUseCase: CreateUserUseCase,
    @Inject(FindMembershipUseCase)
    private readonly findMembershipUseCase: FindMembershipUseCase,
    @Inject(GetShippedRoleUseCase)
    private readonly getShippedRoleUseCase: GetShippedRoleUseCase,
    @Inject(ListPermissionsByKeysUseCase)
    private readonly listPermissionsByKeysUseCase: ListPermissionsByKeysUseCase,
    @Inject(CreatePlatformRoleUseCase)
    private readonly createPlatformRoleUseCase: CreatePlatformRoleUseCase,
    @Inject(GetRoleKeysUseCase)
    private readonly getRoleKeysUseCase: GetRoleKeysUseCase,
    @Inject(CreateMembershipUseCase)
    private readonly createMembershipUseCase: CreateMembershipUseCase,
    @Inject(CompleteSignInOrchestrator)
    private readonly completeSignInOrchestrator: CompleteSignInOrchestrator,
  ) {}

  async create(request: TestOperatorRequest): Promise<TestOperator> {
    const platform = await this.getOrganizationUseCase.execute({
      slug: PLATFORM_ORGANIZATION_SLUG,
    }, {
      reader: systemReader(),
    })
    const found = await this.findUserUseCase.execute({
// turystack:if email_proof
      email: request.email,
// turystack:else
      identifier: request.phone,
// turystack:end
    }, {
      reader: systemReader(),
    })
// turystack:if sign_in_password
    const password = randomBytes(24).toString('base64url')
// turystack:end
    const person =
      found ??
      (await this.createUserUseCase.execute({
// turystack:if email && account_form
        email: request.email,
// turystack:end
// turystack:if email_verification && sign_up_phone_code || email_required && account_form && !sign_in_password
        email_verified: true,
// turystack:end
        locale: baseLocale,
// turystack:if account_form
        name: 'Platform Operator',
// turystack:else
        social_identity: {
          email: request.email,
          email_verified: true,
          id: request.email,
          name: 'Platform Operator',
          provider: '__SOCIAL_PROVIDER__',
        },
// turystack:end
// turystack:if sign_in_password
        password,
// turystack:end
// turystack:if phone_required
        phone: request.phone,
// turystack:end
      }, {
      reader: systemReader(),
    }))
    const member = await this.findMembershipUseCase.execute({
      organization_id: platform.organization_id,
      user_id: person.user_id,
    }, {
      reader: systemReader(),
    })
    const operatorRole = await this.getShippedRoleUseCase.execute({
      key: OPERATOR_ROLE_KEY,
    }, {
      reader: systemReader(),
    })
    let keys: string[] | undefined

    if (member) {
      keys =
        member.role_id === operatorRole.role_id
          ? undefined
          : await this.getRoleKeysUseCase.execute({
              role_id: member.role_id,
            }, {
      reader: systemReader(),
    })
    } else if (request.keys === undefined) {
      await this.createMembershipUseCase.execute({
        organization_id: platform.organization_id,
        role_id: operatorRole.role_id,
        user_id: person.user_id,
      }, {
      reader: systemReader(),
    })
    } else {
      const permissions = request.keys as PermissionKey[]
      const narrowed = await this.createPlatformRoleUseCase.execute({
        created_by: person.user_id,
        grants: await this.listPermissionsByKeysUseCase.execute({
          keys: permissions,
        }, {
      reader: systemReader(),
    }),
        name: request.name,
        organization_id: platform.organization_id,
        permissions,
      }, {
      reader: systemReader(),
    })

      keys = narrowed.permissions
      await this.createMembershipUseCase.execute({
        organization_id: platform.organization_id,
        role_id: narrowed.role_id,
        user_id: person.user_id,
      }, {
      reader: systemReader(),
    })
    }

    const completion =
      request.transaction_id === undefined
        ? undefined
        : await this.completeSignInOrchestrator.execute({
            method: '__SESSION_METHOD__',
// turystack:if sign_in_password
            password_changed_at: person.password_changed_at,
// turystack:end
            transaction_id: request.transaction_id,
            user_id: person.user_id,
          })

    return {
// turystack:if email_required
      email: person.email,
// turystack:else
      email: request.email,
// turystack:end
      keys,
// turystack:if sign_in_password
      operator_password: found ? undefined : password,
// turystack:end
      organization_id: platform.organization_id,
// turystack:if phone_required
      phone: person.phone,
// turystack:end
      redirect_to: completion?.type === 'redirect' ? completion.url : undefined,
      user_id: person.user_id,
    }
  }
}
