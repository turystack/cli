import type { PlatformUser } from '@/~sdk/types/platform-user'
import type { PlatformUserListItem } from '@/~sdk/types/platform-user-list-item'
import { CUSTOMER_ROLE } from '@/support/test/fixtures/users.constants'

/** A page of a list, as the API answers one. */
export function pageOf<T>(data: T[]) {
  return {
    data,
    meta: {
      limit: 10,
      mode: 'page' as const,
      page: 1,
      total_items: data.length,
      total_pages: data.length === 0 ? 0 : 1,
    },
  }
}

export function makeUser(overrides: Partial<PlatformUser> = {}): PlatformUser {
  return {
    created_at: '2026-09-01T14:20:02.000Z',
    // turystack:if email
    email: 'ana@acme.test',
    email_verified: true,
    // turystack:end
    last_signed_in_at: '2026-09-07T09:41:33.000Z',
    locale: 'pt-br',
    name: 'Ana Ribeiro',
    // turystack:if phone_required
    phone: '+5511998877665',
    phone_verified: true,
    // turystack:else
    // turystack:if phone
    phone: null,
    phone_verified: false,
    // turystack:end
    // turystack:end
    user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
    ...overrides,
  }
}

export function makeListedUser(
  overrides: Partial<PlatformUserListItem> = {},
): PlatformUserListItem {
  return {
    ...makeUser(),
    roles: [
      CUSTOMER_ROLE,
    ],
    ...overrides,
  }
}
