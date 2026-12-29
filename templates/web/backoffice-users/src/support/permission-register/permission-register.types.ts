import type { PermissionKey } from '@/~sdk/types/permission-key'

// The keys the contract publishes type every permission of the screens: one outside the API's catalogue does not compile.
declare module '@turystack/react-ui' {
  interface TuryPermissionRegistry {
    permission: PermissionKey
  }
}
