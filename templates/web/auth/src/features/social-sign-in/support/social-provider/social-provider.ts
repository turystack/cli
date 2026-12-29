// turystack:file-if sign_in_social
import type { SocialProviderSetting } from '@turystack/infra/site-config'

import { siteConfig } from '__SCOPE__/web-ui/client'
import type { UserSocialIdentityProvider } from '@/~sdk/types/user-social-identity-provider'
import { userSocialIdentityProviderSchema } from '@/~sdk/types/user-social-identity-provider.schema'

export type OfferedProviderSetting = SocialProviderSetting & {
  provider: UserSocialIdentityProvider
}

function isOffered(
  setting: SocialProviderSetting,
): setting is OfferedProviderSetting {
  return userSocialIdentityProviderSchema.safeParse(setting.provider).success
}

// The providers this stage holds the public id of, among the ones the API verifies.
export function offeredProviders(): OfferedProviderSetting[] {
  return (siteConfig().socialProviders ?? []).filter(isOffered)
}
