import { describe, expect, it } from 'vitest'

import { onlyOperation } from './api-reference.client'

describe('onlyOperation', () => {
  it('keeps what the path declares for all its operations, and drops the other methods', () => {
    const parameters = [
      {
        in: 'path',
        name: 'invitation_id',
      },
    ]
    const operation = {
      operationId: 'console.getInvitation',
      tags: [
        'console/invitation',
      ],
    }

    expect(
      onlyOperation(
        {
          paths: {
            '/invitations/{invitation_id}': {
              delete: {
                operationId: 'console.deleteInvitation',
              },
              get: operation,
              parameters,
            },
          },
          tags: [
            {
              name: 'console/invitation',
            },
            {
              name: 'console/member',
            },
          ],
        },
        'console.getInvitation',
      ),
    ).toMatchObject({
      paths: {
        '/invitations/{invitation_id}': {
          get: operation,
          parameters,
        },
      },
      tags: [
        {
          name: 'console/invitation',
        },
      ],
    })
  })
})
