import { describe, expect, it } from 'vitest'

import { readSignInSearch } from './sign-in-search'

describe('readSignInSearch', () => {
  it('keeps the transaction, the client and the hint the authorization server sent', () => {
    expect(
      readSignInSearch({
        client_id: '__PRODUCT_APP__',
        login_hint: 'invitation:k3Jf9xQ2',
        transaction_id: 'tx_1',
      }),
    ).toEqual({
      client_id: '__PRODUCT_APP__',
      login_hint: 'invitation:k3Jf9xQ2',
      transaction_id: 'tx_1',
    })
  })

  it.each([
    {},
    {
      client_id: 7,
      login_hint: null,
      transaction_id: 42,
    },
    {
      transaction_id: [
        'tx_1',
        'tx_2',
      ],
    },
  ])('reads anything else as nothing: %o', (search) => {
    expect(readSignInSearch(search)).toEqual({
      client_id: '',
      login_hint: '',
      transaction_id: '',
    })
  })
})
