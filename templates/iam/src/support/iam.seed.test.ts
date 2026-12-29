// turystack:file-if workspaces
import type { PrefixedId } from '@turystack/fields'
import { Logger } from '@nestjs/common'
import { describe, expect, it, vi } from 'vitest'

// turystack:if localized_content
import type { I18nService } from '@turystack/nestjs-database'
// turystack:end
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
// turystack:if localized_content

import { CONTENT_REFERENCE_LOCALE } from '__SCOPE__/database'
// turystack:end

import { SHIPPED_ROLE_SEEDS } from '@/support/iam.seed.data.js'
import { SeedIam } from '@/support/iam.seed.js'

import { mockOrganization } from '@/entities/organization/index.js'
import {
  mockPermission,
  PERMISSION,
  PERMISSIONS,
} from '@/entities/permission/index.js'
import { mockRole } from '@/entities/role/index.js'
import { mockWorkspace } from '@/entities/workspace/index.js'

const STORED = PERMISSIONS.map((entry, index) =>
  mockPermission({
    key: entry.key,
    permission_id: `prm_${String(index).padStart(24, '0')}`,
  }),
)

function seeder(
  options: {
    held?: string[]
    heldBy?: Record<string, string[]>
    lost?: boolean
    platform?: boolean
    roles?: boolean
    stored?: ReturnType<typeof mockPermission>[]
    written?: ReturnType<typeof mockRole>[]
  } = {},
) {
  const permissionRepository = fakeRepository<'iam_permission'>({
    findMany: vi.fn().mockResolvedValue(options.stored ?? []),
    insertMany: vi.fn().mockImplementation(
      async (
        rows: {
          key: string
        }[],
      ) =>
        (options.lost ? [] : rows).map((row, index) =>
          mockPermission({
            key: row.key,
            permission_id: `prm_${String(index).padStart(24, 'C')}`,
          }),
        ),
    ),
  })
  const workspaceRepository = fakeRepository<'iam_workspace'>({
    insert: vi.fn().mockResolvedValue(mockWorkspace()),
  })
  const organizationRepository = fakeRepository<'iam_organization'>({
    exists: vi.fn().mockResolvedValue(options.platform ?? false),
    insert: vi.fn().mockResolvedValue(mockOrganization()),
  })
  const roleRepository = fakeRepository<'iam_role'>({
    findFirst: vi
      .fn()
      .mockResolvedValue(options.roles ? mockRole() : undefined),
    findMany: vi.fn().mockResolvedValue(options.written ?? []),
    insert: vi.fn().mockResolvedValue(mockRole()),
// turystack:if localized_content
    updateById: vi.fn().mockResolvedValue(mockRole()),
// turystack:end
  })
// turystack:if localized_content
  const i18nService = {
    writeCuratedTexts: vi.fn().mockResolvedValue(true),
  }
// turystack:end
  const rolePermissionRepository = fakeRepository<'iam_role_permission'>({
    findMany: vi.fn().mockImplementation(async (query: unknown) => {
      const where = readQuery(query).where as {
        and?: {
          inArray: [
            string,
            string[],
          ]
        }[]
        eq?: [
          string,
          string,
        ]
      }
      const roleIds = where.and
        ? (where.and.find((condition) => condition.inArray[0] === 'role_id')
            ?.inArray[1] ?? [])
        : [
            where.eq?.[1] ?? '',
          ]

      return roleIds.flatMap((roleId) =>
        (options.heldBy?.[roleId] ?? options.held ?? []).map(
          (permissionId) => ({
            permission_id: permissionId,
            role_id: roleId,
          }),
        ),
      )
    }),
    insertMany: vi.fn().mockResolvedValue([]),
  })

  return {
// turystack:if localized_content
    i18nService,
// turystack:end
    organizationRepository,
    permissionRepository,
    rolePermissionRepository,
    roleRepository,
    seed: new SeedIam(
      permissionRepository,
      workspaceRepository,
      organizationRepository,
      roleRepository,
      rolePermissionRepository,
// turystack:if localized_content
      i18nService as unknown as I18nService,
// turystack:end
    ),
    workspaceRepository,
  }
}

describe('SeedIam', () => {
  describe('execute', () => {
    it('creates the platform organization and its workspace on an empty database', async () => {
      const { organizationRepository, seed, workspaceRepository } = seeder()

      await seed.execute()

      expect(organizationRepository.insert).toHaveBeenCalled()
      expect(workspaceRepository.insert).toHaveBeenCalled()
    })

    it('leaves the platform alone when it is already there', async () => {
      const { organizationRepository, seed, workspaceRepository } = seeder({
        platform: true,
      })

      await seed.execute()

      expect(organizationRepository.insert).not.toHaveBeenCalled()
      expect(workspaceRepository.insert).not.toHaveBeenCalled()
    })

    it('writes every permission the catalogue declares, in one statement', async () => {
      const { permissionRepository, seed } = seeder()

      await seed.execute()

      expect(
        vi.mocked(permissionRepository.insertMany).mock.calls,
      ).toHaveLength(1)
      expect(
        vi.mocked(permissionRepository.insertMany).mock.calls[0]?.[0],
      ).toHaveLength(PERMISSIONS.length)
    })

    it('writes only what the database is missing', async () => {
      const { permissionRepository, seed } = seeder({
        stored: PERMISSIONS.map((entry, index) =>
          mockPermission({
            key: entry.key,
            permission_id: `prm_${String(index).padStart(24, '0')}`,
          }),
        ),
      })

      await seed.execute()

      expect(permissionRepository.insertMany).not.toHaveBeenCalled()
    })

    it('writes every role the product ships, with its grants', async () => {
      const { roleRepository, rolePermissionRepository, seed } = seeder()

      await seed.execute()

      expect(vi.mocked(roleRepository.insert).mock.calls).toHaveLength(
        SHIPPED_ROLE_SEEDS.length,
      )
      expect(
        vi.mocked(rolePermissionRepository.insertMany).mock.calls,
      ).toHaveLength(SHIPPED_ROLE_SEEDS.length)
    })

// turystack:if localized_content
    it('writes each shipped role in every language of the product', async () => {
      const { i18nService, seed } = seeder()

      await seed.execute()

      expect(i18nService.writeCuratedTexts.mock.calls).toEqual(
        SHIPPED_ROLE_SEEDS.map((shipped) => [
          'iam_role',
          mockRole().role_id,
          {
            description: {
              sourceLocale: CONTENT_REFERENCE_LOCALE,
              texts: shipped.description,
            },
            name: {
              sourceLocale: CONTENT_REFERENCE_LOCALE,
              texts: shipped.name,
            },
          },
        ]),
      )
    })

    it('rewords a shipped role whose words changed in the catalogue, and only it', async () => {
      const [first] = SHIPPED_ROLE_SEEDS
      const { roleRepository, seed } = seeder({
        roles: true,
      })

      vi.mocked(roleRepository.findFirst).mockResolvedValueOnce(
        mockRole({
          description: first?.description[CONTENT_REFERENCE_LOCALE],
          name: first?.name[CONTENT_REFERENCE_LOCALE],
        }) as never,
      )

      await seed.execute()

      expect(roleRepository.updateById).toHaveBeenCalledTimes(
        SHIPPED_ROLE_SEEDS.length - 1,
      )
    })

// turystack:end
    it('leaves a role that already holds what the catalogue grants it alone', async () => {
      const { roleRepository, rolePermissionRepository, seed } = seeder({
        held: STORED.map((permission) => permission.permission_id),
        roles: true,
        stored: STORED,
      })

      await seed.execute()

      expect(roleRepository.insert).not.toHaveBeenCalled()
      expect(rolePermissionRepository.insertMany).not.toHaveBeenCalled()
    })

    it('grants an existing shipped role the key it is missing, once', async () => {
      const missing = STORED.find(
        (permission) => permission.key === PERMISSION.console.profile.read,
      )
      const { roleRepository, rolePermissionRepository, seed } = seeder({
        held: STORED.filter((permission) => permission !== missing).map(
          (permission) => permission.permission_id,
        ),
        roles: true,
        stored: STORED,
      })

      await seed.execute()

      expect(roleRepository.insert).not.toHaveBeenCalled()
      expect(vi.mocked(rolePermissionRepository.insertMany).mock.calls).toEqual(
        SHIPPED_ROLE_SEEDS.filter((system) =>
          system.permissions.includes(PERMISSION.console.profile.read),
        ).map(() => [
          [
            {
              permission_id: missing?.permission_id,
              role_id: mockRole().role_id,
            },
          ],
        ]),
      )
      expect(
        readQuery(
          vi.mocked(rolePermissionRepository.findMany).mock.calls[0]?.[0],
        ).where,
      ).toEqual({
        eq: [
          'role_id',
          mockRole().role_id,
        ],
      })
    })

    it('grants a role an organization wrote its members’ own account, and nothing else', async () => {
      const custom = mockRole({
        key: 'auditor',
        kind: 'organization',
        name: 'Auditor',
        organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
        role_id: 'rol_custom100000000000000000',
      })
      const { rolePermissionRepository, seed } = seeder({
        held: STORED.map((permission) => permission.permission_id),
        heldBy: {
          'rol_custom100000000000000000': [],
        },
        roles: true,
        stored: STORED,
        written: [
          mockRole(),
          custom,
        ],
      })
      const id = (key: string) =>
        STORED.find((permission) => permission.key === key)?.permission_id

      await seed.execute()

      const calls = vi.mocked(rolePermissionRepository.insertMany).mock.calls
      const granted = (calls[0]?.[0] ?? []).map((grant) => grant.permission_id)

      expect(calls).toHaveLength(1)
      expect(calls[0]?.[0].every((grant) => grant.role_id === 'rol_custom100000000000000000')).toBe(
        true,
      )
      expect(granted).toEqual(
        expect.arrayContaining([
          id(PERMISSION.console.profile.read),
          id(PERMISSION.console.profile.update),
// turystack:if open_sign_up
          id(PERMISSION.console.organization.create),
// turystack:else
          id(PERMISSION.console.organization.list),
// turystack:end
        ]),
      )
      for (const permissionId of granted) {
        expect(
          STORED.find((permission) => permission.permission_id === permissionId)
            ?.key,
// turystack:if open_sign_up
// turystack:if notice_preference
        ).toMatch(/:(?:(?:notification|notification_preference|profile|session)\.[a-z_]+|organization\.(?:create|list))$/u)
// turystack:else
        ).toMatch(/:(?:(?:profile|session)\.[a-z_]+|organization\.(?:create|list))$/u)
// turystack:end
// turystack:else
// turystack:if notice_preference
        ).toMatch(/:(?:(?:notification|notification_preference|profile|session)\.[a-z_]+|organization\.list)$/u)
// turystack:else
        ).toMatch(/:(?:(?:profile|session)\.[a-z_]+|organization\.list)$/u)
// turystack:end
// turystack:end
      }
      expect(granted).not.toContain(id(PERMISSION.console.member.invite))
    })

    it('converges every written role with one read and one write', async () => {
      const roleIds: PrefixedId<'rol'>[] = [
        'rol_custom100000000000000000',
        'rol_custom200000000000000000',
        'rol_custom300000000000000000',
      ]
      const written = roleIds.map((roleId) =>
        mockRole({
          kind: 'organization',
          organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
          role_id: roleId,
        }),
      )
      const { rolePermissionRepository, seed } = seeder({
        held: STORED.map((permission) => permission.permission_id),
        heldBy: {
          'rol_custom100000000000000000': [],
          'rol_custom200000000000000000': [],
          'rol_custom300000000000000000': [],
        },
        roles: true,
        stored: STORED,
        written,
      })

      await seed.execute()

      const convergence = vi
        .mocked(rolePermissionRepository.findMany)
        .mock.calls.filter(
          ([query]) => 'and' in (readQuery(query).where as object),
        )

      expect(convergence).toHaveLength(1)
      expect(rolePermissionRepository.insertMany).toHaveBeenCalledTimes(1)
      expect(
        new Set(
          vi
            .mocked(rolePermissionRepository.insertMany)
            .mock.calls[0]?.[0].map((grant) => grant.role_id),
        ),
      ).toEqual(
        new Set([
          'rol_custom100000000000000000',
          'rol_custom200000000000000000',
          'rol_custom300000000000000000',
        ]),
      )
    })

    it('grants again a pair someone removed from a written role', async () => {
      const pair = new Set<string>([
        PERMISSION.console.profile.read,
        PERMISSION.console.profile.update,
// turystack:if email_proof
        PERMISSION.console.profile.change_email,
        PERMISSION.console.profile.confirm_email_change,
// turystack:end
// turystack:if phone_proof
        PERMISSION.console.profile.change_phone,
        PERMISSION.console.profile.confirm_phone_change,
// turystack:end
// turystack:if open_sign_up
        PERMISSION.console.organization.create,
// turystack:else
        PERMISSION.console.organization.list,
// turystack:end
      ])
      const { rolePermissionRepository, seed } = seeder({
        held: STORED.map((permission) => permission.permission_id),
        heldBy: {
          'rol_custom100000000000000000': STORED.filter(
            (permission) => !pair.has(permission.key),
          ).map((permission) => permission.permission_id),
        },
        roles: true,
        stored: STORED,
        written: [
          mockRole({
            kind: 'organization',
            organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
            role_id: 'rol_custom100000000000000000',
          }),
        ],
      })

      await seed.execute()

      expect(
        vi
          .mocked(rolePermissionRepository.insertMany)
          .mock.calls[0]?.[0].map(
            (grant) =>
              STORED.find(
                (permission) =>
                  permission.permission_id === grant.permission_id,
              )?.key,
          )
          .sort(),
      ).toEqual(
        [
          ...pair,
        ].sort(),
      )
    })

    it('leaves a written role that already holds its own profile alone', async () => {
      const { rolePermissionRepository, seed } = seeder({
        held: STORED.map((permission) => permission.permission_id),
        roles: true,
        stored: STORED,
        written: [
          mockRole({
            kind: 'organization',
            organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
            role_id: 'rol_custom100000000000000000',
          }),
        ],
      })

      await seed.execute()

      expect(rolePermissionRepository.insertMany).not.toHaveBeenCalled()
    })

    it('reports a permission the database holds and the catalogue does not', async () => {
      const { seed } = seeder({
        stored: [
          mockPermission({
            key: 'console:something.removed',
            permission_id: 'prm_000000000000000000000000',
          }),
        ],
      })
      const warn = vi
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined)

      await expect(seed.execute()).resolves.toBeUndefined()

      expect(warn).toHaveBeenCalledWith({
        message:
          'permission is in the database and not in the code — roles may still grant it',
        permission: 'console:something.removed',
      })
      warn.mockRestore()
    })
  })

  describe('what it reads', () => {
    it('looks for the platform by its slug, removed or not', async () => {
      const { organizationRepository, seed } = seeder()

      await seed.execute()

      expect(
        readQuery(vi.mocked(organizationRepository.exists).mock.calls[0]?.[0]),
      ).toMatchObject({
        where: {
          eq: [
            'slug',
            'platform',
          ],
        },
        withDeleted: true,
      })
    })

    it('looks for each shipped role among the roles no organization owns', async () => {
      const { roleRepository, seed } = seeder()

      await seed.execute()

      expect(
        readQuery(vi.mocked(roleRepository.findFirst).mock.calls[0]?.[0]),
      ).toMatchObject({
        where: {
          and: [
            {
              eq: [
                'key',
                SHIPPED_ROLE_SEEDS[0]?.key,
              ],
            },
            {
              isNull: 'organization_id',
            },
          ],
        },
        withDeleted: true,
      })
    })
  })

  describe('a catalogue write that came back short', () => {
    it('grants only what the table holds', async () => {
      const { roleRepository, rolePermissionRepository, seed } = seeder({
        lost: true,
      })

      await seed.execute()

      expect(roleRepository.insert).toHaveBeenCalledTimes(SHIPPED_ROLE_SEEDS.length)
      expect(rolePermissionRepository.insertMany).not.toHaveBeenCalled()
    })

    it('grants a written role nothing it cannot find in the table', async () => {
      const { rolePermissionRepository, seed } = seeder({
        lost: true,
        written: [
          mockRole({
            kind: 'organization',
            organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
            role_id: 'rol_custom100000000000000000',
          }),
        ],
      })

      await seed.execute()

      const convergence = vi
        .mocked(rolePermissionRepository.findMany)
        .mock.calls.filter(
          ([query]) => 'and' in (readQuery(query).where as object),
        )

      expect(convergence).toHaveLength(0)
      expect(rolePermissionRepository.insertMany).not.toHaveBeenCalled()
    })
  })
})
