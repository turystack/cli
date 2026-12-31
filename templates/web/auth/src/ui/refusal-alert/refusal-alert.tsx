import { useTranslations } from 'use-intl'

import { Alert, Button } from '@turystack/react-ui'

import type { RefusalAlertProps } from '@/ui/refusal-alert/refusal-alert.types'

/** What was refused, above the form, with the way out when no other try inside this sign-in can pass. */
// turystack:if company && open_sign_up
export function RefusalAlert({
  message,
  onSignInAgain,
  onSignUp,
}: RefusalAlertProps) {
// turystack:else
export function RefusalAlert({ message, onSignInAgain }: RefusalAlertProps) {
// turystack:end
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
{/* turystack:if company && open_sign_up */}
      {onSignUp ? (
        <Alert.Action>
          <Button
            onClick={onSignUp}
            size="sm"
            variant="link"
          >
            {t('createAccount')}
          </Button>
        </Alert.Action>
      ) : null}
{/* turystack:end */}
    </Alert>
  )
}
