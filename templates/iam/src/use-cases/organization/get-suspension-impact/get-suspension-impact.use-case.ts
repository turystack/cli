// turystack:file-if company
import { Injectable } from '@nestjs/common'

import { ACTION_IMPACT_SAMPLE_MAX } from '@turystack/fields'
import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import type { GetSuspensionImpactInput, GetSuspensionImpactOptions } from '@/use-cases/organization/get-suspension-impact/get-suspension-impact.types.js'

@Injectable()
export class GetSuspensionImpactUseCase {
  constructor(
    @InjectRepository('iam_organization')
    private readonly organizationRepository: Repository<'iam_organization'>,
  ) {}

  async execute(input: GetSuspensionImpactInput, options: GetSuspensionImpactOptions) {
    const organization = await this.organizationRepository.findByIdOrThrow(
      input.organization_id,
      () =>
        new iamExceptions.organizationNotFound({
          organization_id: input.organization_id,
        }),
      { reader: options.reader,
        with: {
          memberships: {
            columns: {
              membership_id: true,
            },
            where: (fields, { eq }) => eq(fields.status, 'active'),
            with: {
              user: {
                columns: {
                  name: true,
                },
              },
            },
          },
        },
      },
    )
    const { reason } = organization.can().suspend
    const memberships = organization.memberships

    return {
      action: input.action,
      blocking:
        reason === null
          ? []
          : [
              {
                code: reason,
                count: 1,
              },
            ],
      impacted:
        memberships.length === 0
          ? []
          : [
              {
                count: memberships.length,
                kind: 'membership',
                sample: memberships
                  .slice(0, ACTION_IMPACT_SAMPLE_MAX)
                  .map((held) => ({
                    id: held.membership_id,
                    label: held.user?.name ?? held.membership_id,
                  })),
              },
            ],
      notice: null,
      reversible: true,
    }
  }
}
