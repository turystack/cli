import { Alert, Button } from '@turystack/react-ui'
import { useEffect } from 'react'
import { useTranslations } from 'use-intl'

import type { ApplicationRootErrorProps } from '@/features/application/components/application-root-error/application-root-error.types.js'
import { reportError } from '@/support/report-error/report-error.js'

/**
 * The boundary at the root of every app, router-free: the route hands
 * it the error and the reset. A render failure is reported and becomes
 * a way back, never a white screen. What lands here has no code to translate,
 * so the words are the generic copy.
 */
export function ApplicationRootError({
  error,
  reset,
}: ApplicationRootErrorProps) {
  const t = useTranslations('app')

  useEffect(() => {
    reportError(error)
  }, [
    error,
  ])

  return (
    <Alert variant="destructive">
      <Alert.Description>{t('errors.unexpected')}</Alert.Description>
      <Alert.Action>
        <Button
          onClick={reset}
          variant="outline"
        >
          {t('actions.tryAgain')}
        </Button>
      </Alert.Action>
    </Alert>
  )
}
