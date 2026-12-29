import { listToQuery } from '@turystack/query-dsl'

export const PENDING_TAB = 'pending'

export const NEW_INVITATION = 'new'

export const PENDING_INVITATIONS = listToQuery({
  operator: 'in',
  values: [
    'pending',
  ],
})
