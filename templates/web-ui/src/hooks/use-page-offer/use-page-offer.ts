import { usePermissions } from '@turystack/react-ui'

import type { ApplicationShellPagePermissions } from '@/layouts/application-shell/application-shell.types.js'
import { permissionsOfPage } from '@/layouts/application-shell/application-shell.utils.js'

/**
 * Whether a link to a page exists for this session: only for who holds any
 * one of the permissions of the page it leads to, read from the app's list.
 * Without it the text stays, and leads nowhere.
 */
export function usePageOffer(
  pagePermissions: ApplicationShellPagePermissions,
): (address: string) => boolean {
  const { can } = usePermissions()

  return (address) => can(permissionsOfPage(address, pagePermissions), 'any')
}
