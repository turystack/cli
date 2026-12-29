import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import {
  OrganizationKindBadge,
  OrganizationStatusBadge,
} from './organization-badges'
import messages from '@/i18n/__BASE_LOCALE__/index'
import { renderWithProviders } from '@turystack/react-testing'

describe('OrganizationKindBadge', () => {
  it.each([
    'customer',
    'platform',
  ] as const)('words the %s kind', (kind) => {
    renderWithProviders(<OrganizationKindBadge kind={kind} />)

    expect(
      screen.getByText(messages.iam.organizations.kinds[kind]),
    ).toBeDefined()
  })
})

describe('OrganizationStatusBadge', () => {
  it.each([
    'active',
    'suspended',
  ] as const)('words the %s status', (status) => {
    renderWithProviders(<OrganizationStatusBadge status={status} />)

    expect(
      screen.getByText(messages.iam.organizations.statuses[status]),
    ).toBeDefined()
  })
})
