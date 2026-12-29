// turystack:if sign_in_password
import { randomBytes } from 'node:crypto'

// turystack:end
import { Inject, Injectable } from '@nestjs/common'

import type {
// turystack:if !sign_in_password
  TestPerson,
// turystack:end
  TestTenant,
  TestTenantFactory,
  TestTenantRequest,
} from '@turystack/nestjs-testing'
// turystack:if !sign_in_password
import type { PrefixedId } from '@turystack/fields'
// turystack:end
import { systemReader } from '@turystack/nestjs-context'

import {
  CreateMembershipUseCase,
  CreateOrganizationUseCase,
// turystack:if workspaces
  CreateWorkspaceUseCase,
// turystack:end
  FOUNDER_ROLE_KEY,
  GetShippedRoleUseCase,
  CreateUserUseCase,
// turystack:if !sign_in_password
  CompleteSignInOrchestrator,
  FindUserUseCase,
// turystack:end
} from '__SCOPE__/iam'

import { baseLocale } from '@/i18n/index.js'

/**
 * How the test audience creates a tenant: the IAM use-cases that open one,
 * so a test tenant is born the way a customer's organization is — no rule
 * skipped — but under the slug the run reserved; the repository marks every
 * row `is_test`.
// turystack:if sign_in_password
 * The password is random and answered once, as `owner_password`: a field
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
    @Inject(CreateOrganizationUseCase)
    private readonly createOrganizationUseCase: CreateOrganizationUseCase,
    @Inject(GetShippedRoleUseCase)
    private readonly getShippedRoleUseCase: GetShippedRoleUseCase,
// turystack:if workspaces
    @Inject(CreateWorkspaceUseCase)
    private readonly createWorkspaceUseCase: CreateWorkspaceUseCase,
// turystack:end
    @Inject(CreateMembershipUseCase)
    private readonly createMembershipUseCase: CreateMembershipUseCase,
// turystack:if !sign_in_password
    @Inject(FindUserUseCase)
    private readonly findUserUseCase: FindUserUseCase,
    @Inject(CompleteSignInOrchestrator)
    private readonly completeSignInOrchestrator: CompleteSignInOrchestrator,
// turystack:end
  ) {}

// turystack:if sign_in_password
  async create(request: TestTenantRequest): Promise<TestTenant> {
// turystack:else
  async create(request: TestTenantRequest): Promise<TestPerson | TestTenant> {
// turystack:end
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
    }, { reader: systemReader() })

    // Asked again by the same address, the person signs in again and nothing is created.
    if (found) {
      return {
        email: request.email,
// turystack:if phone_required
        phone: request.phone,
// turystack:end
        redirect_to: await this.redirectOf(found.user_id, request),
        user_id: found.user_id,
      }
    }

// turystack:end
    const owner = await this.createUserUseCase.execute({
// turystack:if email && account_form
      email: request.email,
// turystack:end
// turystack:if email_verification && sign_up_phone_code || email_required && account_form && !sign_in_password || email_required && account_form && !open_sign_up
      email_verified: true,
// turystack:end
      locale: baseLocale,
// turystack:if account_form
      name: 'Tenant Owner',
// turystack:else
      social_identity: {
        email: request.email,
        email_verified: true,
        id: request.email,
        name: 'Tenant Owner',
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
    })
    const organization = await this.createOrganizationUseCase.execute({
      name: request.name,
      slug: request.slug,
    }, {
      reader: systemReader(),
    })
    const founder = await this.getShippedRoleUseCase.execute({
      key: FOUNDER_ROLE_KEY,
    }, {
      reader: systemReader(),
    })

// turystack:if workspaces
    await this.createWorkspaceUseCase.execute({
      is_default: true,
      name: organization.name,
      organization_id: organization.organization_id,
    }, {
      reader: systemReader(),
    })
// turystack:end
    await this.createMembershipUseCase.execute({
      organization_id: organization.organization_id,
      role_id: founder.role_id,
      user_id: owner.user_id,
    }, {
      reader: systemReader(),
    })

    return {
// turystack:if email_required
      email: owner.email,
// turystack:else
      email: request.email,
// turystack:end
      organization_id: organization.organization_id,
// turystack:if phone_required
      phone: owner.phone,
// turystack:end
// turystack:if sign_in_password
      owner_password: password,
// turystack:else
      redirect_to: await this.redirectOf(owner.user_id, request),
// turystack:end
      user_id: owner.user_id,
    }
  }
// turystack:if !sign_in_password

  /** Where the authorization in progress goes once the person completed it. */
  private async redirectOf(
    userId: PrefixedId<'usr'>,
    request: TestTenantRequest,
  ): Promise<string | undefined> {
    if (request.transaction_id === undefined) {
      return undefined
    }

    const completion = await this.completeSignInOrchestrator.execute({
      method: '__SESSION_METHOD__',
      transaction_id: request.transaction_id,
      user_id: userId,
    })

    return completion.type === 'redirect' ? completion.url : undefined
  }
// turystack:end
}
