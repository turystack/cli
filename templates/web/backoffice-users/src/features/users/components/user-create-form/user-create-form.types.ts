// turystack:file-if customer_by_team
import type { PlatformUser } from '@/~sdk/types/platform-user'

export type UserCreateFormProps = {
  onCancel?: () => void
  onCreated?: (user: PlatformUser) => void
  onDirtyChange?: (dirty: boolean) => void
}
