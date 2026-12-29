import {
  ListSchema,
  PaginationSchema,
  SearchSchema,
  SortSchema,
} from '@turystack/query-dsl'

// turystack:if company_invite_only
import type {
  INVITATIONS_TAB,
  MEMBERS_TAB,
} from '@/features/platform/support/platform/platform.constants'
// turystack:else
import type { MEMBERS_TAB } from '@/features/platform/support/platform/platform.constants'
// turystack:end
import type { ListSearch } from '__SCOPE__/web-ui'
// turystack:if company_invite_only
import type { Invitation } from '@/~sdk/types/invitation'
// turystack:end

export const organizationListQuery = {
  kind: ListSchema([
    'customer',
    'platform',
  ]),
  pagination: PaginationSchema({
    maxLimit: 50,
  }),
  search: SearchSchema({
    fields: [
      'name',
      'slug',
    ],
  }),
  sort: SortSchema(
    [
      'created_at',
      'name',
      'status',
    ],
    {
      default: [
        {
          direction: 'desc',
          field: 'created_at',
        },
      ],
    },
  ),
  status: ListSchema([
    'active',
    'suspended',
  ]),
}

export const organizationMemberListQuery = {
  pagination: PaginationSchema({
    maxLimit: 50,
  }),
  sort: SortSchema(
    [
      'created_at',
      'status',
    ],
    {
      default: [
        {
          direction: 'asc',
          field: 'created_at',
        },
      ],
    },
  ),
}

// turystack:if company_invite_only
export const organizationInvitationListQuery = {
  pagination: PaginationSchema({
    maxLimit: 50,
  }),
  sort: SortSchema(
    [
      'created_at',
      'status',
    ],
    {
      default: [
        {
          direction: 'desc',
          field: 'created_at',
        },
      ],
    },
  ),
}

export type OrganizationTab =
  | typeof INVITATIONS_TAB
  | typeof MEMBERS_TAB
  | undefined
// turystack:else
export type OrganizationTab = typeof MEMBERS_TAB | undefined
// turystack:end

export type OrganizationSearch = ListSearch & {
// turystack:if company_invite_only
  invitation?: Invitation['invitation_id']
// turystack:end
  tab?: OrganizationTab
}

