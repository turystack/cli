import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import { CircleAlertIcon } from '@turystack/react-icons'
import { Button, EmptyState } from '@turystack/react-ui'
import { useEffect } from 'react'
import { useTranslations } from 'use-intl'

import { reportError } from '@/support/report-error/report-error.js'
import type { ApplicationReadFailureProps } from '@/ui/application-read-failure/application-read-failure.types.js'

/**
 * An account read that failed: the error's own text, translated by its code
 *, and a retry. A failure nobody expected — a 5xx, no answer —
 * is reported once, through the repository's reporter.
 */
export function ApplicationReadFailure({
  error,
  onRetry,
  size = 'sm',
}: ApplicationReadFailureProps) {
  const t = useTranslations('app')
  const errorText = useErrorText()

  useEffect(() => {
    const unexpected = isUnexpected(error)

    if (unexpected) {
      reportError(error)
    }
  }, [
    error,
  ])

  return (
    <EmptyState
      action={
        <Button
          onClick={onRetry}
          variant="outline"
        >
          {t('actions.tryAgain')}
        </Button>
      }
      description={errorText(error)}
      icon={<CircleAlertIcon />}
      size={size}
      title={t('readFailed')}
    />
  )
}
