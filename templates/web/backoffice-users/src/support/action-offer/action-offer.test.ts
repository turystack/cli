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
    'iam.invitation_closed',
    // turystack:if company
    'iam.organization_already_suspended',
    'iam.organization_not_suspended',
    'iam.platform_always_active',
    // turystack:end
    'iam.role_in_use',
    'iam.role_not_editable',
  ])('takes out what the state rules out: %s', (code) => {
    expect(isActionOffered(refusedBy(code))).toBe(false)
  })

  it.each([
    'iam.last_operator',
    // turystack:if company
    'iam.last_owner',
    // turystack:end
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
          verdict: refusedBy('iam.last_operator'),
        },
        {
          ...ACTION,
          id: 'ruled-out',
          verdict: refusedBy('iam.invitation_closed'),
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
