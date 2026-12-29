import { Page } from '@turystack/react-ui'

import type { ApplicationPageHeaderProps } from '@/ui/application-page-header/application-page-header.types.js'

/**
 * The title of every page of an app (owner decision 2026-11-29): the page's
 * icon — the same as its item in the rail — in the header's tinted square,
 * then the title and what the page holds, its action at the end of the row.
 * The icon is required, so no page reaches the screen without one; a detail
 * page adds the way back to its list, an eyebrow and the record's chip.
 */
export function ApplicationPageHeader({
  action,
  back,
  badge,
  description,
  eyebrow,
  icon,
  title,
}: ApplicationPageHeaderProps) {
  if (back === undefined) {
    return (
      <Page.Header
        action={action}
        badge={badge}
        description={description}
        eyebrow={eyebrow}
        icon={icon}
        title={title}
      />
    )
  }

  return (
    <Page.Header
      action={action}
      back={back}
      badge={badge}
      description={description}
      eyebrow={eyebrow}
      icon={icon}
      title={title}
    />
  )
}
