// turystack:file-if company
import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import type { Organization } from '@/entities/organization/index.js'
import type { GetOrganizationInput, GetOrganizationOptions } from '@/use-cases/organization/get-organization/get-organization.types.js'

@Injectable()
export class GetOrganizationUseCase {
  constructor(
    @InjectRepository('iam_organization')
    private readonly organizationRepository: Repository<'iam_organization'>,
  ) {}

  async execute(input: GetOrganizationInput, options: GetOrganizationOptions): Promise<Organization> {
    const bySlug = 'slug' in input

    if (bySlug) {
      return this.organizationRepository.findFirstOrThrow(
        { reader: options.reader,
          where: (fields, { eq }) => eq(fields.slug, input.slug),
        },
        () =>
          new iamExceptions.organizationNotFound({
            slug: input.slug,
          }),
      )
    }

    const organization = await this.organizationRepository.findByIdOrThrow(
      input.organization_id,
      () =>
        new iamExceptions.organizationNotFound({
          organization_id: input.organization_id,
        }), { reader: options.reader },
    )

    return organization
  }
}
