import { describe, expect, it } from 'vitest'

import { SYSTEM_ACTOR } from '@turystack/nestjs-events'

import { AUDIT_EVENT_ACTIONS } from '__SCOPE__/database'

import { mockAuditFact } from '@/entities/audit-event/audit-event.mock.js'
import {
  changeOf,
  iamAuditEventCatalog,
  isPersonActor,
  personOf,
} from '@/entities/audit-event/audit-event-catalog/index.js'

const { person: PERSON } = mockAuditFact()
const USER_ID = 'usr_00UTbTGAj02vptbQdLyYx7M9'

describe('the catalogue', () => {
  it('records every action the table takes, and no other', () => {
    expect(
      iamAuditEventCatalog.map(({ action }) => action).toSorted(),
    ).toEqual(AUDIT_EVENT_ACTIONS.toSorted())
  })

  it('writes one field before and after', () => {
    expect(changeOf('status', 'active', 'suspended')).toEqual({
      status: {
        after: 'suspended',
        before: 'active',
      },
    })
  })

  it('counts a person and an operator as somebody, and the system as nobody', () => {
    expect(isPersonActor(PERSON)).toBe(true)
    expect(
      isPersonActor({
        ...PERSON,
        actor_kind: 'operator',
      }),
    ).toBe(true)
    expect(isPersonActor(SYSTEM_ACTOR)).toBe(false)
  })

  it('keeps the person of the session, and names the one of the fact when no session carried them', () => {
    expect(personOf(USER_ID, PERSON)).toBe(PERSON)
    expect(personOf(null, SYSTEM_ACTOR)).toBe(SYSTEM_ACTOR)
    expect(personOf(USER_ID, SYSTEM_ACTOR)).toEqual({
      ...SYSTEM_ACTOR,
      actor_kind: 'user',
      actor_user_id: USER_ID,
    })
  })
})
