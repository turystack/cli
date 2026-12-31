// turystack:file-if company && sign_up_email_code || company && sign_up_form && sign_up_phone_code || company && open_sign_up && sign_in_social
import { useEffect } from 'react'
import { useTranslations } from 'use-intl'

import { Button, Flex } from '@turystack/react-ui'

import type { AccountExistedProps } from '@/ui/account-existed/account-existed.types'
import { AuthHeading } from '@/ui/auth-heading/auth-heading'

// The sign-in it holds is good for one minute.
const CONTINUES_AFTER_MILLISECONDS = 30_000

/** Says a sign-up reused the account the person already had, and goes on by itself before the sign-in ends. */
export function AccountExisted({ onContinue }: AccountExistedProps) {
  const t = useTranslations('app.accountExisted')

  useEffect(() => {
    const timer = setTimeout(onContinue, CONTINUES_AFTER_MILLISECONDS)

    return () => {
      clearTimeout(timer)
    }
  }, [
    onContinue,
  ])

  return (
    <Flex align="stretch" direction="column" gap="md">
      <AuthHeading description={t('description')} title={t('title')} />
      <Button block onClick={onContinue}>
        {t('continue')}
      </Button>
    </Flex>
  )
}
