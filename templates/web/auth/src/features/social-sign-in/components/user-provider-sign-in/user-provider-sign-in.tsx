// turystack:file-if sign_in_social && !sign_in_password && !sign_in_code
import { useTranslations } from 'use-intl'

import { Flex, Typography } from '@turystack/react-ui'

import { brand } from '__SCOPE__/brand'
import { SocialSignInButtons } from '@/features/social-sign-in/components/social-sign-in-buttons/social-sign-in-buttons'
import type { UserProviderSignInProps } from '@/features/social-sign-in/components/user-provider-sign-in/user-provider-sign-in.types'
import { AuthHeading } from '@/ui/auth-heading/auth-heading'

export function UserProviderSignIn({
  clientId,
// turystack:if sign_in_apple
  onSignedIn,
// turystack:end
  transactionId,
}: UserProviderSignInProps) {
  const t = useTranslations('iam.signIn')

  if (!transactionId) {
    return <Typography>{t('missingTransaction')}</Typography>
  }

  return (
    <Flex align="stretch" direction="column" gap="md">
      <AuthHeading
        description={t('description')}
        title={t('title', {
          brand: brand.name,
        })}
      />
      <SocialSignInButtons
        clientId={clientId}
// turystack:if sign_in_apple
        onSignedIn={onSignedIn}
// turystack:end
        transactionId={transactionId}
      />
    </Flex>
  )
}
