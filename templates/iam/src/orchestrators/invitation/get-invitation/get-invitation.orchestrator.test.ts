import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'

import { mockInvitation } from '@/entities/invitation/index.js'
import { GetInvitationOrchestrator } from '@/orchestrators/invitation/get-invitation/index.js'
import type { GetAcceptableInvitationUseCase } from '@/use-cases/invitation/get-acceptable-invitation/index.js'

const SYSTEM = {
  reader: systemReader(),
}


function readInvitation(invitation: unknown) {
  const findAcceptableInvitation = {
    execute: vi.fn().mockResolvedValue(invitation),
  }

  return {
    findAcceptableInvitation,
    readInvitation: new GetInvitationOrchestrator(
      findAcceptableInvitation as unknown as GetAcceptableInvitationUseCase,
    ),
  }
}

describe('GetInvitationOrchestrator', () => {
  it('shows who invites and to what, and never whether the address has an account', async () => {
    const invitation = Object.assign(mockInvitation(), {
      organization: {
        kind: 'platform',
        name: 'Acme Viagens',
      },
      role: {
        key: 'member',
        name: 'Member',
      },
// turystack:if workspaces
      workspace: {
        name: 'Operações',
      },
// turystack:end
    })
    const read = readInvitation(invitation)

    await expect(
      read.readInvitation.execute({
        token: '__PROVED_TOKEN__',
      }),
    ).resolves.toEqual({
// turystack:if invite_link
      destination: null,
// turystack:end
// turystack:if invite_to_email && invite_to_phone
      phone: null,
// turystack:end
      __INVITED_CONTACT__: '__INVITED_VALUE__',
      expires_at: invitation.expires_at,
      organization: {
        kind: 'platform',
        name: 'Acme Viagens',
      },
      role: {
        key: 'member',
        name: 'Member',
      },
// turystack:if workspaces
      workspace: {
        name: 'Operações',
      },
// turystack:end
    })
    expect(read.findAcceptableInvitation.execute).toHaveBeenCalledWith({
      token: '__PROVED_TOKEN__',
    }, SYSTEM)
  })

// turystack:if invite_link
  it('masks the contact on a copied link, which may be with anyone', async () => {
    const read = readInvitation(
      Object.assign(mockInvitation(), {
// turystack:if company
        organization: null,
// turystack:end
        role: null,
// turystack:if workspaces
        workspace: null,
// turystack:end
      }),
    )
    const shown = await read.readInvitation.execute({
      token: 'the-token',
    })

    expect(shown.__INVITED_CONTACT__).toBeNull()
    expect(shown.destination).toContain('•')
    expect(JSON.stringify(shown)).not.toContain('__INVITED_VALUE__')
  })

// turystack:end
  it('shows empty names for what was not read', async () => {
    const read = readInvitation(
      Object.assign(mockInvitation(), {
        organization: null,
        role: null,
// turystack:if workspaces
        workspace: null,
// turystack:end
      }),
    )

    await expect(
      read.readInvitation.execute({
        token: '__PROVED_TOKEN__',
      }),
    ).resolves.toMatchObject({
      organization: {
        kind: 'customer',
        name: '',
      },
      role: {
        key: '',
        name: '',
      },
// turystack:if workspaces
      workspace: null,
// turystack:end
    })
  })
})
