import { describe, expect, it } from 'vitest'

import { SHIPPED_ROLE_SEEDS } from '@/support/iam.seed.data.js'

import { PERMISSIONS } from '@/entities/permission/index.js'
import { CUSTOMER_ROLE_KEY, OPERATOR_ROLE_KEY } from '@/entities/role/index.js'

function keysOf(role: string) {
  return (
    SHIPPED_ROLE_SEEDS.find((shipped) => shipped.key === role)?.permissions ??
    []
  ).toSorted()
}

function catalogueOf(audience: string) {
  return PERMISSIONS.filter((permission) => permission.audience === audience)
    .map((permission) => permission.key)
    .toSorted()
}

describe('the roles the product ships', () => {
  it('ships one role per side of the product, each with a description', () => {
    expect(
      SHIPPED_ROLE_SEEDS.map((role) => [
        role.key,
        role.audience,
      ]),
    ).toEqual([
      [
        CUSTOMER_ROLE_KEY,
        'customer',
      ],
      [
        OPERATOR_ROLE_KEY,
        'platform',
      ],
    ])
    expect(SHIPPED_ROLE_SEEDS.every((role) => role.description)).toBe(true)
  })

  it('gives each one every key of its own side, and none of the other', () => {
    expect(keysOf(CUSTOMER_ROLE_KEY)).toEqual(catalogueOf('customer'))
    expect(keysOf(OPERATOR_ROLE_KEY)).toEqual(catalogueOf('backoffice'))
  })
})
