// turystack:file-if invite_link
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'

import { answerWith } from '__SCOPE__/web-ui/testing'
import { sendInvitationCode } from '@/~sdk/invitation/send-invitation-code'
import { verifyInvitation } from '@/~sdk/invitation/verify-invitation'
import { InvitationContactProof } from '@/features/invitation/components/invitation-contact-proof/invitation-contact-proof'
import messages from '@/i18n/__BASE_LOCALE__/index'
import { makeCodeDispatch } from '@/support/test/fixtures/code-dispatch'

const copy = messages.iam.invitation
const send = vi.fn()
const verify = vi.fn()

answerWith(sendInvitationCode, send)
answerWith(verifyInvitation, verify)

/** The code field measures itself; jsdom has nothing to measure with. */
class NoResize {
  disconnect() {
    return undefined
  }

  observe() {
    return undefined
  }

  unobserve() {
    return undefined
  }
}

function nothingThere() {
  return null
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', NoResize)
  document.elementFromPoint = nothingThere
  send.mockImplementation(() => Promise.resolve(makeCodeDispatch()))
})

function mount() {
  const onProved = vi.fn()
  const view = renderWithProviders(
    <InvitationContactProof
      clientId="__INVITATION_APP__"
      destination="b•••@acme.test"
      onProved={onProved}
      token="k3Jf9xQ2"
    />,
  )

  return {
    ...view,
    onProved,
  }
}

async function submitCode() {
  const user = userEvent.setup()

  await user.click(
    screen.getByRole('button', {
      name: copy.proofSend,
    }),
  )
  await user.type(
    await screen.findByRole('textbox', {
      name: copy.proofCode,
    }),
    '482913',
  )
  await user.click(
    screen.getByRole('button', {
      name: copy.proofSubmit,
    }),
  )
}

describe('InvitationContactProof', () => {
  it('says where the code goes, masked, and sends nothing by itself', () => {
    mount()

    expect(
      screen.getByText(
        copy.proofDescription.replace('{contact}', 'b•••@acme.test'),
      ),
    ).toBeDefined()
    expect(send).not.toHaveBeenCalled()
  })

  it('trades the code for the token that proves the contact', async () => {
    verify.mockResolvedValue({
      invitation_token: 'k3Jf9xQ2.p7Lm',
    })

    const { onProved } = mount()

    await submitCode()

    await vi.waitFor(() => {
      expect(onProved).toHaveBeenCalledWith('k3Jf9xQ2.p7Lm')
    })
    expect(send).toHaveBeenCalledWith({
      body: {
        token: 'k3Jf9xQ2',
      },
    })
    expect(verify).toHaveBeenCalledWith({
      body: {
        code: '482913',
        token: 'k3Jf9xQ2',
      },
    })
  })

  it('says a wrong code in the words of the API, and proves nothing', async () => {
    verify.mockRejectedValue(apiFailure(400, 'iam.verification_failed', 'Failed'))

    const { onProved } = mount()

    await submitCode()

    expect(
      await screen.findByText(messages.iam.errors.verification_failed),
    ).toBeDefined()
    expect(onProved).not.toHaveBeenCalled()
  })

  it('says a code that could not be sent', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    send.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )
    mount()

    await userEvent.setup().click(
      screen.getByRole('button', {
        name: copy.proofSend,
      }),
    )

    expect(
      await screen.findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    expect(await axe(container)).toHaveNoViolations()
  })
})
