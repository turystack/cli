// turystack:file-if sign_in_social
import type { UserSocialIdentity } from '@/register.js'

export type UserSocialIdentitiesCardProps = {
  /** The app's audience, whose keys open the person's own actions. */
  audience: string
  /** The provider accounts linked to the person's; none shows no card. */
  identities: UserSocialIdentity[]
  /** The unlinking, handed to the app; the confirmation stays pending until it settles. */
  onUnlinkSocialIdentity: (
    userSocialIdentityId: UserSocialIdentity['user_social_identity_id'],
  ) => Promise<unknown>
}

export type UserSocialIdentityRowProps = Pick<
  UserSocialIdentitiesCardProps,
  'audience'
> & {
  identity: UserSocialIdentity
  onUnlink: (identity: UserSocialIdentity) => void
}
