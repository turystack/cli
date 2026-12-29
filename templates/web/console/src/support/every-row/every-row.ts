import { queryOptions } from '@tanstack/react-query'

import { everyRow } from '__SCOPE__/web-ui'
import { listOrganizations } from '@/~sdk/organization/list-organizations'
import { listRoles } from '@/~sdk/role/list-roles'
// turystack:if workspaces
import { listWorkspaces } from '@/~sdk/workspace/list-workspaces'
// turystack:end

// Every key starts as its list's own: what refreshes the list refreshes the picker.
export function everyRoleQueryOptions() {
  return queryOptions({
    queryFn: ({ signal }) =>
      everyRow((parameters) =>
        listRoles.fetch(parameters, {
          signal,
        }),
      ),
    queryKey: [
      ...listRoles.key(),
      'every',
    ],
  })
}

// turystack:if workspaces
export function everyWorkspaceQueryOptions() {
  return queryOptions({
    queryFn: ({ signal }) =>
      everyRow((parameters) =>
        listWorkspaces.fetch(parameters, {
          signal,
        }),
      ),
    queryKey: [
      ...listWorkspaces.key(),
      'every',
    ],
  })
}

// turystack:end
export function everyOwnOrganizationQueryOptions() {
  return queryOptions({
    queryFn: ({ signal }) =>
      everyRow((parameters) =>
        listOrganizations.fetch(parameters, {
          signal,
        }),
      ),
    queryKey: [
      ...listOrganizations.key(),
      'every',
    ],
  })
}
