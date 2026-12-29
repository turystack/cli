import type { ProtectedProviderProps } from '@turystack/react-ui'

import type { UserProfile } from '@/register.js'

/**
 * The provider's contract: the ids the profile holds, whether the
 * profile is still on its way, and every `Protected` below.
 */
export type UserPermissionsProviderProps = Pick<
  ProtectedProviderProps,
  'children' | 'loading'
> & {
  permissions: UserProfile['permissions']
}
