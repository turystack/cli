// turystack:file-if localized_content
import { describe, expect, it } from 'vitest'

import { SHIPPED_ROLE_SEEDS } from '@/support/iam.seed.data.js'

// turystack:if content_inputs
import {
  mockRole,
  mockRoleTexts,
  mockShippedRoleTexts,
} from '@/entities/role/index.js'
// turystack:else
import { mockShippedRoleTexts } from '@/entities/role/index.js'
// turystack:end

describe('mockShippedRoleTexts', () => {
  it('finds the words of each shipped role by its key', () => {
    const texts = mockShippedRoleTexts()

    for (const seed of SHIPPED_ROLE_SEEDS) {
      expect(texts.get(seed.key)?.name).toEqual(seed.name)
    }
  })
})
// turystack:if content_inputs

describe('mockRoleTexts', () => {
  it('says a shipped role in its own words, and any other the same in every language', () => {
    const [shipped] = SHIPPED_ROLE_SEEDS
    const own = mockRole({
      description: null,
      key: 'suporte',
      name: 'Suporte',
    })

    expect(
      mockRoleTexts(
        mockRole({
          key: shipped?.key,
        }),
      ).name,
    ).toEqual(shipped?.name)
    expect(new Set(Object.values(mockRoleTexts(own).name))).toEqual(
      new Set([
        'Suporte',
      ]),
    )
    expect(mockRoleTexts(own).description).toBeNull()
  })
})
// turystack:end
