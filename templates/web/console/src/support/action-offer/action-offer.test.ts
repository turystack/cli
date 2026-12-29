import { describe, expect, it } from 'vitest'

import { isActionOffered, offeredActions } from './action-offer'
import { EXPLAINED_CODES, STATE_CODES } from './action-offer.constants'

const ACTION = {
  id: 'edit',
  label: 'Edit',
  onSelect: () => undefined,
}

function refusedBy(reason: string | null) {
  return {
    allowed: false,
    reason,
  }
}

describe('isActionOffered', () => {
  it('offers what the record allows', () => {
    expect(
      isActionOffered({
        allowed: true,
        reason: null,
      }),
    ).toBe(true)
  })

  it.each([
    // turystack:if workspaces
    'iam.default_workspace',
    // turystack:end
    'iam.invitation_closed',
    'iam.role_in_use',
    'iam.role_not_editable',
  ])('takes out what the state rules out: %s', (code) => {
    expect(isActionOffered(refusedBy(code))).toBe(false)
  })

  it.each([
    'iam.last_operator',
    'iam.last_owner',
    'iam.role_above_yours',
    'iam.role_unavailable',
  ])('keeps what someone can unlock: %s', (code) => {
    expect(isActionOffered(refusedBy(code))).toBe(true)
  })

  it('keeps a code nobody classified, and takes out a refusal with nothing to say', () => {
    expect(isActionOffered(refusedBy('iam.unheard_of'))).toBe(true)
    expect(isActionOffered(refusedBy(null))).toBe(false)
  })

  it('decides each code once', () => {
    expect(
      [
        ...STATE_CODES,
      ].filter((code) => EXPLAINED_CODES.has(code)),
    ).toEqual([])
  })
})

describe('offeredActions', () => {
  it('keeps the action no rule blocks and the explained one, without the verdict', () => {
    expect(
      offeredActions([
        ACTION,
        {
          ...ACTION,
          id: 'explained',
          verdict: refusedBy('iam.last_owner'),
        },
        {
          ...ACTION,
          id: 'ruled-out',
          verdict: refusedBy('iam.role_in_use'),
        },
      ]),
    ).toEqual([
      ACTION,
      {
        ...ACTION,
        id: 'explained',
      },
    ])
  })
})
