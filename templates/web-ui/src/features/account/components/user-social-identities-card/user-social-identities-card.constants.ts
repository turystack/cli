// turystack:file-if sign_in_social
import type { UserSocialProvider } from '@/register.js'

/** Each provider by its own name, the same in every language. */
export const USER_SOCIAL_PROVIDER_NAMES: Record<UserSocialProvider, string> = {
  // turystack:if sign_in_apple
  apple: 'Apple',
  // turystack:end
  // turystack:if sign_in_facebook
  facebook: 'Facebook',
  // turystack:end
  // turystack:if sign_in_google
  google: 'Google',
  // turystack:end
  // turystack:if sign_in_microsoft
  microsoft: 'Microsoft',
  // turystack:end
}
