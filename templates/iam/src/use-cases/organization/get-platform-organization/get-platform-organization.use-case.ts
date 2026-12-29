// turystack:file-if company
import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import type { GetPlatformOrganizationInput, GetPlatformOrganizationOptions } from '@/use-cases/organization/get-platform-organization/get-platform-organization.types.js'

@Injectable()
export class GetPlatformOrganizationUseCase {
  constructor(
    @InjectRepository('iam_organization')
    private readonly organizationRepository: Repository<'iam_organization'>,
  ) {}

  async execute(input: GetPlatformOrganizationInput, options: GetPlatformOrganizationOptions) {
    const organization = await this.organizationRepository.findByIdOrThrow(
      input.organization_id,
      () =>
        new iamExceptions.organizationNotFound({
          organization_id: input.organization_id,
        }), { reader: options.reader },
    )

    return organization.describe()
  }
}
