import { useTranslations } from 'use-intl'

import { Alert, Button } from '@turystack/react-ui'

import type { RefusalAlertProps } from '@/ui/refusal-alert/refusal-alert.types'

/** What was refused, above the form, with the way out when no other try inside this sign-in can pass. */
export function RefusalAlert({ message, onSignInAgain }: RefusalAlertProps) {
  const t = useTranslations('app.actions')

  if (message === undefined) {
    return null
  }

  return (
    <Alert variant="destructive">
      <Alert.Description>{message}</Alert.Description>
      {onSignInAgain ? (
        <Alert.Action>
          <Button
            onClick={onSignInAgain}
            size="sm"
            variant="link"
          >
            {t('signInAgain')}
          </Button>
        </Alert.Action>
      ) : null}
    </Alert>
  )
}
