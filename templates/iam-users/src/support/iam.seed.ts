// turystack:if localized_content
import { Inject, Injectable, Logger } from '@nestjs/common'
// turystack:else
import { Injectable, Logger } from '@nestjs/common'
// turystack:end

import { systemReader } from '@turystack/nestjs-context'
import {
// turystack:if localized_content
  I18nService,
// turystack:end
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { unique } from '@turystack/utils'
// turystack:if localized_content

import { CONTENT_REFERENCE_LOCALE } from '__SCOPE__/database'
// turystack:end

import { SHIPPED_ROLE_SEEDS } from '@/support/iam.seed.data.js'
import type { RoleSeed } from '@/support/iam.seed.types.js'

import { type Permission, PERMISSIONS } from '@/entities/permission/index.js'
import { Role } from '@/entities/role/index.js'

@Injectable()
export class SeedIam {
  private readonly logger = new Logger(SeedIam.name)

  constructor(
    @InjectRepository('iam_permission')
    private readonly permissionRepository: Repository<'iam_permission'>,
    @InjectRepository('iam_role')
    private readonly roleRepository: Repository<'iam_role'>,
    @InjectRepository('iam_role_permission')
    private readonly rolePermissionRepository: Repository<'iam_role_permission'>,
// turystack:if localized_content
    @Inject(I18nService)
    private readonly i18nService: I18nService,
// turystack:end
  ) {}

  @Transactional()
  async execute() {
    const permissionIds = await this.seedPermissions()

    for (const role of SHIPPED_ROLE_SEEDS) {
      await this.seedRole(role, permissionIds)
    }

    await this.grantOwnAccount(permissionIds)
  }

  private async grantOwnAccount(
    permissionIds: Map<string, Permission['permission_id']>,
  ): Promise<void> {
    const required = (await this.roleRepository.findMany({
      reader: systemReader(),
    }))
      .filter((role) => !role.isShipped())
      .flatMap((role) =>
        Role.ownAccountKeys(role.audience).flatMap((key) => {
          const permissionId = permissionIds.get(key)

          return permissionId
            ? [
                {
                  permission_id: permissionId,
                  role_id: role.role_id,
                },
              ]
            : []
        }),
      )

    if (required.length === 0) {
      return
    }

    const held = await this.rolePermissionRepository.findMany({
      where: (fields, { and, inArray }) =>
        and(
          inArray(
            fields.role_id,
            unique(required.map((grant) => grant.role_id)),
          ),
          inArray(
            fields.permission_id,
            unique(required.map((grant) => grant.permission_id)),
          ),
        ),
    })
    const granted = new Set(
      held.map((grant) => `${grant.role_id}:${grant.permission_id}`),
    )
    const grants = required.filter(
      (grant) => !granted.has(`${grant.role_id}:${grant.permission_id}`),
    )

    if (grants.length > 0) {
      await this.rolePermissionRepository.insertMany(grants)
    }
  }

  private async grantMissing(
    roleId: Role['role_id'],
    keys: string[],
    permissionIds: Map<string, Permission['permission_id']>,
  ): Promise<void> {
    const held = await this.rolePermissionRepository.findMany({
      where: (fields, { eq }) => eq(fields.role_id, roleId),
    })
    const granted = new Set(held.map((grant) => grant.permission_id))
    const grants = unique(keys).flatMap((key) => {
      const permissionId = permissionIds.get(key)

      if (!permissionId) {
        return []
      }

      const alreadyGranted = granted.has(permissionId)

      return !alreadyGranted
        ? [
            {
              permission_id: permissionId,
              role_id: roleId,
            },
          ]
        : []
    })

    if (grants.length > 0) {
      await this.rolePermissionRepository.insertMany(grants)
    }
  }

  private async seedPermissions(): Promise<Map<string, Permission['permission_id']>> {
    const stored = await this.permissionRepository.findMany({
      reader: systemReader(),
    })
    const byKey = new Map(
      stored.map((permission) => [
        permission.key,
        permission.permission_id,
      ]),
    )
    const missing = PERMISSIONS.filter(
      (permission) => !byKey.has(permission.key),
    )

    if (missing.length > 0) {
      const permissionsCreated = await this.permissionRepository.insertMany(
        missing.map((permission) => ({
          audience: permission.audience,
          description: permission.description,
          key: permission.key,
        })),
        {
      reader: systemReader(),
    },
      )

      for (const permission of permissionsCreated) {
        byKey.set(permission.key, permission.permission_id)
      }
    }

    const known = new Set<string>(
      PERMISSIONS.map((permission) => permission.key),
    )

    for (const permission of stored) {
      const inCatalogue = known.has(permission.key)

      if (!inCatalogue) {
        this.logger.warn({
          message:
            'permission is in the database and not in the code — roles may still grant it',
          permission: permission.key,
        })
      }
    }

    return byKey
  }

  private async seedRole(
    seed: RoleSeed,
    permissionIds: Map<string, Permission['permission_id']>,
  ): Promise<void> {
    const existing = await this.roleRepository.findFirst({
      reader: systemReader(),
      where: (fields, { eq }) => eq(fields.key, seed.key),
      withDeleted: true,
    })
// turystack:if localized_content
    const reference = {
      description: seed.description[CONTENT_REFERENCE_LOCALE],
      name: seed.name[CONTENT_REFERENCE_LOCALE],
    }
// turystack:end
    const role =
      existing ??
      (await this.roleRepository.insert({
        audience: seed.audience,
        key: seed.key,
// turystack:if localized_content
        ...reference,
// turystack:else
        description: seed.description,
        name: seed.name,
// turystack:end
      }, {
      reader: systemReader(),
    }))
// turystack:if localized_content
    const reworded =
      role.name !== reference.name || role.description !== reference.description

    if (reworded) {
      await this.roleRepository.updateById(role.role_id, reference, {
        reader: systemReader(),
      })
    }

    await this.i18nService.writeCuratedTexts('iam_role', role.role_id, {
      description: {
        sourceLocale: CONTENT_REFERENCE_LOCALE,
        texts: seed.description,
      },
      name: {
        sourceLocale: CONTENT_REFERENCE_LOCALE,
        texts: seed.name,
      },
    })
// turystack:end
    await this.grantMissing(
      role.role_id,
      [
        ...seed.permissions,
        ...Role.ownAccountKeys(seed.audience),
      ],
      permissionIds,
    )
  }
}
