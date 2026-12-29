import { Inject, Injectable } from '@nestjs/common'

import {
// turystack:if content_inputs
  I18nService,
// turystack:end
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import { iamExceptions } from '@/support/iam.exceptions.js'
// turystack:if content_inputs
import { curatedRoleTexts } from '@/support/role-texts.js'
// turystack:end

import {
  Role,
  RoleCreated,
  ROLE_RELATIONS,
} from '@/entities/role/index.js'
import type { CreateRoleInput, CreateRoleOptions } from '@/use-cases/role/create-role/create-role.types.js'

@Injectable()
export class CreateRoleUseCase {
  constructor(
    @InjectRepository('iam_role')
    private readonly roleRepository: Repository<'iam_role'>,
    @InjectRepository('iam_role_permission')
    private readonly rolePermissionRepository: Repository<'iam_role_permission'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
// turystack:if content_inputs
    @Inject(I18nService)
    private readonly i18nService: I18nService,
// turystack:end
  ) {}

  @Transactional()
  async execute(input: CreateRoleInput, options: CreateRoleOptions) {
    Role.checkIfGrantable(input.permissions)
    Role.checkIfWithin(input.permissions, input.actor)

    const key = Role.keyOf(input.name)
    const roleKeyTaken = await this.roleRepository.exists({ reader: options.reader,
      where: (fields, { eq }) => eq(fields.key, key),
      withDeleted: true,
    })

    if (roleKeyTaken) {
      throw new iamExceptions.roleAlreadyExists()
    }

    const roleCreated = await this.roleRepository.insert({
      audience: 'platform',
      description: input.description ?? null,
      key,
      name: input.name,
    }, { reader: options.reader })

    await this.rolePermissionRepository.insertMany(
      input.grants.map((grant) => ({
        permission_id: grant.permission_id,
        role_id: roleCreated.role_id,
      })),
    )

// turystack:if content_inputs
    if (input.texts) {
      await this.i18nService.writeCuratedTexts(
        'iam_role',
        roleCreated.role_id,
        curatedRoleTexts(input.texts),
      )
    }

// turystack:end
    this.publisherService.publish(RoleCreated, roleCreated)

    const role = await this.roleRepository.findByIdOrThrow(
      roleCreated.role_id,
      () => new iamExceptions.roleUnavailable(),
      { reader: options.reader,
        with: ROLE_RELATIONS,
      },
    )

    return role.describe(role, input.actor)
  }
}
