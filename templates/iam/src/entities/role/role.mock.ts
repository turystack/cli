import type { z } from 'zod'

// turystack:if localized_content
import { keyBy } from '@turystack/utils'

// turystack:end
// turystack:if content_inputs
import { CONTENT_LOCALES, type ContentTexts } from '__SCOPE__/database'
// turystack:end
// turystack:if localized_content
import { SHIPPED_ROLE_SEEDS } from '@/support/iam.seed.data.js'

// turystack:end
import { Role } from '@/entities/role/role.entity.js'
// turystack:if content_inputs
import type { RoleTexts } from '@/entities/role/role.types.js'
// turystack:end
import type { roleSchema } from '@/entities/role/role.schema.js'

export function mockRole(overrides: Partial<z.infer<typeof roleSchema>> = {}): Role {
  return new Role({
    description: 'Full access to the organization, including its members.',
    key: 'owner',
    kind: 'environment',
    name: 'Owner',
    organization_id: null,
    role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
    updated_at: new Date('2026-09-07T09:41:33.000Z'),
    ...overrides,
  })
}
// turystack:if localized_content

export function mockShippedRoleTexts() {
  return keyBy(SHIPPED_ROLE_SEEDS, (seed) => seed.key)
}
// turystack:end
// turystack:if content_inputs

export function everyLanguage(text: string): ContentTexts {
  return Object.fromEntries(
    CONTENT_LOCALES.map((locale) => [
      locale,
      text,
    ]),
  ) as ContentTexts
}

export function mockRoleTexts(
  role: Pick<Role, 'description' | 'key' | 'name'>,
): RoleTexts {
  const shipped = SHIPPED_ROLE_SEEDS.find((seed) => seed.key === role.key)

  if (shipped) {
    return {
      description: shipped.description,
      name: shipped.name,
    }
  }

  return {
    description: role.description === null ? null : everyLanguage(role.description),
    name: everyLanguage(role.name),
  }
}
// turystack:end
