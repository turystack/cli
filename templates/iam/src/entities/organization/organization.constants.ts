// turystack:file-if company
import type { OwnOrganizationListQuery } from '@/entities/organization/organization.types.js'

// The slug of the one organization the platform operators belong to.
export const PLATFORM_ORGANIZATION_SLUG = 'platform'

// How many times founding an organization tries again when its slug was just taken.
export const ORGANIZATION_FOUNDING_ATTEMPTS = 3

// How many numbered slugs (`acme`, `acme-1`…) are tried before a timestamp makes one unique.
export const MAX_ORGANIZATION_SLUG_ATTEMPTS = 50

// The longest slug a name gives: a numbered or timestamped suffix still fits the 60 the slug holds.
export const ORGANIZATION_SLUG_BASE_LENGTH = 40

// The oldest organization a person has left, where their session goes next.
export const NEXT_OWN_ORGANIZATION_QUERY: OwnOrganizationListQuery = {
  pagination: {
    limit: 1,
    mode: 'page',
    page: 1,
  },
  sort: [
    {
      direction: 'asc',
      field: 'created_at',
    },
  ],
}
