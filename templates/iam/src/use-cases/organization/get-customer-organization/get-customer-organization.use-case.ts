// turystack:file-if company_invite_only
import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import type { Organization } from '@/entities/organization/index.js'
import type { GetCustomerOrganizationInput, GetCustomerOrganizationOptions } from '@/use-cases/organization/get-customer-organization/get-customer-organization.types.js'

// The platform's own team has its own permissions: what is done to a customer never reaches it.
@Injectable()
export class GetCustomerOrganizationUseCase {
  constructor(
    @InjectRepository('iam_organization')
    private readonly organizationRepository: Repository<'iam_organization'>,
  ) {}

  async execute(input: GetCustomerOrganizationInput, options: GetCustomerOrganizationOptions): Promise<Organization> {
    const organization = await this.organizationRepository.findByIdOrThrow(
      input.organization_id,
      () =>
        new iamExceptions.organizationNotFound({
          organization_id: input.organization_id,
        }), { lock: options.lock, reader: options.reader },
    )

    organization.checkIfServedBy('customer')

    return organization
  }
}
