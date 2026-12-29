import { Unavailable } from '@turystack/react-ui'

import { usePermissionReason } from '@/hooks/use-permission-reason/use-permission-reason.js'
import { ApplicationLoading } from '@/ui/application-loading/application-loading.js'
import type { ApplicationProtectedSectionProps } from '@/ui/application-protected-section/application-protected-section.types.js'

/**
 * A section only who holds its permission reads. The section is mounted with
 * the permission alone, so its reads — the table, the counts, the options of
 * its filters — are never sent without it: the reason stands in its place,
 * and the loading state while the permissions are on their way.
 */
export function ApplicationProtectedSection({
  children,
  headingLevel = 2,
  permissionIds,
}: ApplicationProtectedSectionProps) {
  const { loading, reason } = usePermissionReason(permissionIds)

  if (loading) {
    return <ApplicationLoading />
  }

  if (reason !== undefined) {
    return (
      <Unavailable
        headingLevel={headingLevel}
        reason={reason}
      />
    )
  }

  return children
}
