import { Inject, Injectable } from '@nestjs/common'

import {
// turystack:if content_inputs
  I18nService,
// turystack:end
  InjectRepository,
// turystack:if localized_content
  readReference,
// turystack:end
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import { iamExceptions } from '@/support/iam.exceptions.js'
// turystack:if content_inputs
import {
  changedRoleTexts,
  curatedRoleTexts,
  readRoleTexts,
} from '@/support/role-texts.js'
// turystack:end

import {
  Role,
  ROLE_RELATIONS,
  RoleUpdated,
} from '@/entities/role/index.js'
import type { UpdateRoleInput, UpdateRoleOptions } from '@/use-cases/role/update-role/update-role.types.js'

@Injectable()
export class UpdateRoleUseCase {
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
  async execute(input: UpdateRoleInput, options: UpdateRoleOptions) {
    const organizationId = input.organization_id
    const scope = organizationId === undefined ? 'platform' : 'organization'
// turystack:if localized_content
    const role = await readReference(() => this.roleRepository.findFirstOrThrow(
// turystack:else
    const role = await this.roleRepository.findFirstOrThrow(
// turystack:end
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
// turystack:if localized_content
    ))
// turystack:else
    )
// turystack:end
    const loaded = Role.keysOf(role.role_permissions)
    const roleWithinReach = role.isWithinReachOf(loaded, input.actor, scope)

    role.checkIfCanUpdate(roleWithinReach, scope)

    const { grants, permissions } = input

    if (permissions !== undefined && grants !== undefined) {
      Role.checkIfGrantableTo(role.kind, permissions)

      const newRoleWithinReach = role.isWithinReachOf(permissions, input.actor, scope)

      if (!newRoleWithinReach) {
        throw new iamExceptions.roleAboveYours()
      }
    }

    const asked =
      permissions === undefined || grants === undefined
        ? loaded
        : Role.grantedKeys(permissions, role.kind)
    const sameGrants = Role.sameKeys(asked, loaded)
    const grantsChanged = !sameGrants

    role.edit({
      description: input.description,
      name: input.name,
    })

// turystack:if content_inputs
    const textChanges = input.texts
      ? changedRoleTexts(
          await readRoleTexts(() =>
            this.roleRepository.findByIdOrThrow(
              role.role_id,
              () => new iamExceptions.roleUnavailable(),
              {
                reader: options.reader,
              },
            ),
          ),
          input.texts,
        )
      : {}
    const textsChanged = Object.keys(textChanges).length > 0
    const roleDirty = role.isDirty() || textsChanged
// turystack:else
    const roleDirty = role.isDirty()
// turystack:end

    if (!roleDirty && !grantsChanged) {
      return role.describe(role, input.actor, scope)
    }

    const roleChanges = {
      ...role.changes(),
// turystack:if content_inputs
      ...textChanges,
// turystack:end
      ...(grantsChanged
        ? {
            permissions: {
              after: [
                ...asked,
              ].sort(),
              before: [
                ...loaded,
              ].sort(),
            },
          }
        : {}),
    }

    if (grantsChanged && grants !== undefined) {
      await this.rolePermissionRepository.deleteMany({
        where: (fields, { eq }) => eq(fields.role_id, role.role_id),
      })
      await this.rolePermissionRepository.insertMany(
        grants.map((grant) => ({
          permission_id: grant.permission_id,
          role_id: role.role_id,
        })),
      )
    }

    await this.roleRepository.update(role, { reader: options.reader,
// turystack:if content_inputs
      touch: grantsChanged || textsChanged,
    })

    if (input.texts && textsChanged) {
      await this.i18nService.writeCuratedTexts(
        'iam_role',
        role.role_id,
        curatedRoleTexts(input.texts),
      )
    }
// turystack:else
      touch: grantsChanged,
    })
// turystack:end

// turystack:if localized_content
    const roleUpdated = await readReference(() => this.roleRepository.findByIdOrThrow(
// turystack:else
    const roleUpdated = await this.roleRepository.findByIdOrThrow(
// turystack:end
      role.role_id,
      () => new iamExceptions.roleUnavailable(),
      { reader: options.reader,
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
// turystack:if localized_content
    ))
// turystack:else
    )
// turystack:end

    this.publisherService.publish(RoleUpdated, {
      ...roleUpdated,
      changes: roleChanges,
      identifier: eventIdentifier(roleUpdated.role_id, roleUpdated.updated_at),
    })

    return roleUpdated.describe(roleUpdated, input.actor, scope)
  }
}
