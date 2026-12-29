import { ProtectedProvider } from '@turystack/react-ui'

import type { UserPermissionsProviderProps } from '@/features/account/components/user-permissions-provider/user-permissions-provider.types.js'

/**
 * What the session may do, for every `Protected` below — the permissions the
 * app read from the profile. Unknown while it loads (`loading`): nothing reads
 * as denied meanwhile; nothing held when it could not be read, since the
 * screens say why.
 */
export function UserPermissionsProvider({
  children,
  loading = false,
  permissions,
}: UserPermissionsProviderProps) {
  return (
    <ProtectedProvider
      loading={loading}
      permissions={permissions}
    >
      {children}
    </ProtectedProvider>
  )
}
