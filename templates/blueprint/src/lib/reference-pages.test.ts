import { describe, expect, it } from 'vitest'

import { isReferencePage } from '@/lib/reference-pages'

describe('isReferencePage', () => {
  it.each([
    'api-reference/console/activity/console-list-activities',
    '/events/iam/membership-deleted',
  ])('leaves %s out of the build', (route) => {
    expect(isReferencePage(route)).toBe(true)
  })

  it.each([
    'api-reference',
    'api-reference/index',
    'api-reference/console',
    'api-reference/console/index',
    'events',
    'events/index',
    'domains/billing/subscription',
  ])('keeps %s in the build', (route) => {
    expect(isReferencePage(route)).toBe(false)
  })
})
