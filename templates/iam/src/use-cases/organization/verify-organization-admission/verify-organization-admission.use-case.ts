// turystack:file-if company
import { Inject, Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { OAuthService } from '@turystack/nestjs-oauth'

import { getClient } from '__SCOPE__/oauth-clients'

import { iamExceptions } from '@/support/iam.exceptions.js'

import type { VerifyOrganizationAdmissionInput, VerifyOrganizationAdmissionOptions } from '@/use-cases/organization/verify-organization-admission/verify-organization-admission.types.js'

@Injectable()
export class VerifyOrganizationAdmissionUseCase {
  constructor(
    @InjectRepository('iam_organization')
    private readonly organizationRepository: Repository<'iam_organization'>,
    @Inject(OAuthService)
    private readonly oauthService: OAuthService,
  ) {}

  async execute(input: VerifyOrganizationAdmissionInput, options: VerifyOrganizationAdmissionOptions): Promise<void> {
    const transaction = await this.oauthService.readTransaction(
      input.transaction_id,
    )
    const organization = await this.organizationRepository.findByIdOrThrow(
      input.organization_id,
      () =>
        new iamExceptions.organizationNotFound({
          organization_id: input.organization_id,
        }), { reader: options.reader },
    )
    const kind = getClient(transaction.client_id)?.organizationKind ?? null

    organization.checkIfServedBy(kind)
  }
}
