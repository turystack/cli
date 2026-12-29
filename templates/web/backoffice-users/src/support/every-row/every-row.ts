import { queryOptions } from '@tanstack/react-query'

import { everyRow } from '__SCOPE__/web-ui'
import { listRoles } from '@/~sdk/role/list-roles'

// The roles a member of the team may hold, as the list's query spells it.
const TEAM_ROLES = 'platform'

// Every key starts as its list's own: what refreshes the list refreshes the picker.
export function everyTeamRoleQueryOptions() {
  return queryOptions({
    queryFn: ({ signal }) =>
      everyRow((parameters) =>
        listRoles.fetch(
          {
            ...parameters,
            // turystack:if company
            kind: TEAM_ROLES,
            // turystack:else
            audience: TEAM_ROLES,
            // turystack:end
          },
          {
            signal,
          },
        ),
      ),
    queryKey: [
      ...listRoles.key(),
      'every',
      TEAM_ROLES,
    ],
  })
}
