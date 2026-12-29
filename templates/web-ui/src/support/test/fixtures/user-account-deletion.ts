import { vi } from 'vitest'

import type { UserAccountDeletionCardProps } from '@/features/account/components/user-account-deletion-card/user-account-deletion-card.types.js'
import { successOutcome } from '@/support/test/fixtures/data-outcome.js'

/** The deletion of the account as the app hands it: nothing forbids it, unless a case says so. */
export function makeUserAccountDeletion(
  overrides: Partial<Omit<UserAccountDeletionCardProps, 'audience'>> = {},
): Omit<UserAccountDeletionCardProps, 'audience'> {
  return {
    impact: successOutcome({
      action: 'delete_account',
      blocking: [],
      impacted: [
        {
          count: 1,
          kind: 'session',
          sample: [
            {
              id: 'ses_00UTbTz3Q02vbMIZo4Vbukdc',
              label: 'Chrome on macOS',
            },
          ],
        },
        // turystack:if company
        {
          count: 1,
          kind: 'organization',
          sample: [
            {
              id: 'org_00UTbS6uO030GzsnP45TGzmy',
              label: 'Ribeiro Turismo',
            },
          ],
        },
        // turystack:end
      ],
      notice: null,
      reversible: false,
    }),
    onDeleteAccount: vi.fn(() => Promise.resolve()),
    onOpenChange: vi.fn(),
    open: false,
    ...overrides,
  }
}
