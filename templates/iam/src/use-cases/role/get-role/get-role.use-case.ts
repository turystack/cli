import { Injectable } from '@nestjs/common'

// turystack:if content_translation
import {
  InjectRepository,
  readReference,
  type Repository,
} from '@turystack/nestjs-database'
// turystack:else
import { InjectRepository, type Repository } from '@turystack/nestjs-database'
// turystack:end

import { iamExceptions } from '@/support/iam.exceptions.js'
// turystack:if content_inputs
import { readRoleTexts } from '@/support/role-texts.js'
// turystack:end

import { ROLE_RELATIONS } from '@/entities/role/index.js'
import type { GetRoleInput, GetRoleOptions } from '@/use-cases/role/get-role/get-role.types.js'

@Injectable()
export class GetRoleUseCase {
  constructor(
    @InjectRepository('iam_role')
    private readonly roleRepository: Repository<'iam_role'>,
  ) {}

  async execute(input: GetRoleInput, options: GetRoleOptions) {
    const organizationId = input.organization_id
    const role = await this.roleRepository.findFirstOrThrow(
      { reader: options.reader,
        where: (fields, { and, eq, isNull, or }) =>
          organizationId === undefined
            ? eq(fields.role_id, input.role_id)
            : and(
                eq(fields.role_id, input.role_id),
                or(
                  and(
                    isNull(fields.organization_id),
                    eq(fields.kind, 'environment'),
                  ),
                  eq(fields.organization_id, organizationId),
                ),
              ),
        with: {
          ...ROLE_RELATIONS,
          organization: {
            columns: {
              name: true,
              organization_id: true,
            },
          },
        },
      },
      () => new iamExceptions.roleUnavailable(),
    )

// turystack:if content_translation
    // An edit opens on what was written, never on a translation of it.
    const reference = await readReference(() =>
      this.roleRepository.findByIdOrThrow(
        role.role_id,
        () => new iamExceptions.roleUnavailable(),
        {
          reader: options.reader,
        },
      ),
    )

    return {
      ...role.describe(
        role,
        input.actor,
        organizationId === undefined ? 'platform' : 'organization',
      ),
      reference: {
        description: reference.description,
        name: reference.name,
      },
    }
// turystack:end
// turystack:if content_inputs
    const texts = await readRoleTexts(() =>
      this.roleRepository.findByIdOrThrow(
        role.role_id,
        () => new iamExceptions.roleUnavailable(),
        {
          reader: options.reader,
        },
      ),
    )

    return {
      ...role.describe(
        role,
        input.actor,
        organizationId === undefined ? 'platform' : 'organization',
      ),
      texts,
    }
// turystack:end
// turystack:if !localized_content
    return role.describe(
      role,
      input.actor,
      organizationId === undefined ? 'platform' : 'organization',
    )
// turystack:end
  }
}
