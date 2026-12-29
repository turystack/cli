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

import {
  mockPermission,
  PERMISSION,
  PERMISSIONS,
} from '@/entities/permission/index.js'
import { mockRole } from '@/entities/role/index.js'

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
    permissionRepository,
    rolePermissionRepository,
    roleRepository,
    seed: new SeedIam(
      permissionRepository,
        roleRepository,
      rolePermissionRepository,
// turystack:if localized_content
      i18nService as unknown as I18nService,
// turystack:end
    ),
  }
}

describe('SeedIam', () => {
  describe('execute', () => {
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
        (permission) => permission.key === PERMISSION.backoffice.profile.read,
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
          system.permissions.includes(PERMISSION.backoffice.profile.read),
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

    it('grants a role the team wrote its holders’ own account, and nothing else', async () => {
      const custom = mockRole({
        key: 'auditor',
        audience: 'platform',
        name: 'Auditor',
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
          id(PERMISSION.backoffice.profile.read),
          id(PERMISSION.backoffice.profile.update),
        ]),
      )
      for (const permissionId of granted) {
        expect(
          STORED.find((permission) => permission.permission_id === permissionId)
            ?.key,
// turystack:if notice_preference
        ).toMatch(/^backoffice:(?:notification|notification_preference|profile|session)\.[a-z_]+$/u)
// turystack:else
        ).toMatch(/^backoffice:(?:profile|session)\.[a-z_]+$/u)
// turystack:end
      }
      expect(granted).not.toContain(id(PERMISSION.backoffice.member.invite))
    })

    it('converges every written role with one read and one write', async () => {
      const roleIds: PrefixedId<'rol'>[] = [
        'rol_custom100000000000000000',
        'rol_custom200000000000000000',
        'rol_custom300000000000000000',
      ]
      const written = roleIds.map((roleId) =>
        mockRole({
          audience: 'platform',
          key: 'auditor',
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
        PERMISSION.backoffice.profile.read,
        PERMISSION.backoffice.profile.update,
// turystack:if email_proof
        PERMISSION.backoffice.profile.change_email,
        PERMISSION.backoffice.profile.confirm_email_change,
// turystack:end
// turystack:if phone_proof
        PERMISSION.backoffice.profile.change_phone,
        PERMISSION.backoffice.profile.confirm_phone_change,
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
            audience: 'platform',
            key: 'auditor',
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
            audience: 'platform',
            key: 'auditor',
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
            key: 'backoffice:something.removed',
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
        permission: 'backoffice:something.removed',
      })
      warn.mockRestore()
    })
  })

  describe('what it reads', () => {
    it('looks for each shipped role by its key, removed or not', async () => {
      const { roleRepository, seed } = seeder()

      await seed.execute()

      expect(
        readQuery(vi.mocked(roleRepository.findFirst).mock.calls[0]?.[0]),
      ).toMatchObject({
        where: {
          eq: [
            'key',
            SHIPPED_ROLE_SEEDS[0]?.key,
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
            audience: 'platform',
            key: 'auditor',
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
