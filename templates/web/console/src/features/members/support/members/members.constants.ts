import { listToQuery } from '@turystack/query-dsl'

// The tab that lists the invitations still waiting for an answer: `?tab=pending`.
export const PENDING_TAB = 'pending'

// The tab of the members themselves, the one the page opens on.
export const MEMBERS_TAB = 'members'

// The address that opens the dialog on an invitation still to be written: `?invitation=new`.
export const NEW_INVITATION = 'new'

// turystack:if invite_workspace_choice
// The workspace choice that invites to the whole organization rather than one workspace.
export const WHOLE_ORGANIZATION = 'organization'

// turystack:end
// The invitations still waiting for an answer, as the list's query spells it.
export const PENDING_INVITATIONS = listToQuery({
  operator: 'in',
  values: [
    'pending',
  ],
})
