import type { PlatformUser } from '@/~sdk/types/platform-user'

export type UserOverviewCardProps = {
  userId: string
}

export type UserOverviewProps = {
  user: PlatformUser
}

export type VerificationBadgeProps = {
  verified: boolean
}
