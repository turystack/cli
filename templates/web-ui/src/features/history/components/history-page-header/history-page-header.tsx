// turystack:file-if audit
import { useTranslations } from 'use-intl'

import { HistoryIcon } from '@turystack/react-icons'

import { ApplicationPageHeader } from '@/ui/application-page-header/application-page-header.js'

/** The title of the history, the same in every application that shows one. */
export function HistoryPageHeader() {
  const t = useTranslations('audit')

  return (
    <ApplicationPageHeader
      description={t('description')}
      icon={<HistoryIcon size={16} />}
      title={t('title')}
    />
  )
}
