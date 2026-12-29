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
    const role = await this.roleRepository.findByIdOrThrow(
      input.role_id,
      () => new iamExceptions.roleUnavailable(),
      { reader: options.reader,
        with: ROLE_RELATIONS,
      },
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
      ...role.describe(role, input.actor),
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
      ...role.describe(role, input.actor),
      texts,
    }
// turystack:end
// turystack:if !localized_content
    return role.describe(role, input.actor)
// turystack:end
  }
}
