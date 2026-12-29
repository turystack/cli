// turystack:file-if email_verification
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from '@turystack/react-ui'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'

import { makeCodeDispatch } from '@/support/test/fixtures/code-dispatch.js'
import type { ApplicationCodeDispatch } from '@/ui/application-code-verification/application-code-verification.types.js'
import {
  UserContactVerification,
  userContactsOf,
} from '@/features/account/components/user-contact-verification/user-contact-verification.js'
import type { UserProfile } from '@/register.js'
import { makeUserProfile } from '@/support/test/fixtures/user-profile.js'
import { messages } from '@/support/test/messages.js'
import { SHIPPED_PERMISSION_KEYS } from '@/support/shipped-permissions/shipped-permissions.constants.js'

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const send = vi.fn(
  () => new Promise<ApplicationCodeDispatch>(() => undefined),
)
const verify = vi.fn(() => new Promise<unknown>(() => undefined))

function mount(profile: UserProfile) {
  return renderWithProviders(
    <UserContactVerification
      audience="__ROLE_APP__"
      onSendVerificationCode={send}
      onVerifyContact={verify}
      profile={profile}
    />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )
}

const copy = messages.iam.security.contact
const code = messages.app.codeVerification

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
})

function verifyButton(name: string) {
  return screen.getByRole('button', {
    name,
  })
}

describe('userContactsOf', () => {
  it('lists the e-mail with its state, and no phone while no SMS channel exists', () => {
    expect(
      userContactsOf(
        makeUserProfile({
          phone: '+5511998877665',
        }),
      ),
    ).toEqual([
      {
        channel: 'email',
        target: 'ana@acme.test',
        verified: true,
      },
    ])
  })
})

describe('UserContactVerification', () => {
  it('says a verified e-mail is so, with nothing left to verify @denial-visible', () => {
    mount(makeUserProfile())

    expect(screen.getByText(copy.verified)).toBeDefined()
    expect(
      screen.queryByRole('button', {
        name: copy.verifyEmail,
      }),
    ).toBeNull()
  })

  it('opens the shared code dialog on the address, its state and what verifying gives', async () => {
    const user = userEvent.setup()

    mount(
      makeUserProfile({
        email_verified: false,
      }),
    )

    await user.click(verifyButton(copy.verifyEmail))

    const dialog = within(
      await screen.findByRole('dialog', {
        name: copy.emailTitle,
      }),
    )

    expect(dialog.getByText(copy.emailDescription)).toBeDefined()
    expect(dialog.getByText('ana@acme.test')).toBeDefined()
    expect(dialog.getByText(copy.unverified)).toBeDefined()
    expect(dialog.getByText(copy.highlights.recover)).toBeDefined()
    expect(dialog.getByText(copy.highlights.notices)).toBeDefined()
  })

  it('sends a code to the e-mail, then verifies it and says so in the dialog', async () => {
    const user = userEvent.setup()

    send.mockResolvedValue(makeCodeDispatch())
    verify.mockResolvedValue(undefined)

    mount(
      makeUserProfile({
        email_verified: false,
      }),
    )

    await user.click(verifyButton(copy.verifyEmail))
    await user.click(
      await screen.findByRole('button', {
        name: code.send,
      }),
    )
    await vi.waitFor(() => {
      expect(send).toHaveBeenCalledWith({
        channel: 'email',
      })
    })
    await user.type(
      await screen.findByRole('textbox', {
        name: code.code,
      }),
      '482913',
    )

    await vi.waitFor(() => {
      expect(verify).toHaveBeenCalledWith({
        channel: 'email',
        code: '482913',
      })
    })
    expect(await screen.findByText(copy.emailVerified)).toBeDefined()
    expect(toast.success).not.toHaveBeenCalled()
  })

  it('shows a refused code in the dialog, in its words', async () => {
    const user = userEvent.setup()

    send.mockResolvedValue(makeCodeDispatch())
    verify.mockRejectedValue(
      apiFailure(400, 'iam.verification_failed', 'Invalid code'),
    )

    mount(
      makeUserProfile({
        email_verified: false,
      }),
    )

    await user.click(verifyButton(copy.verifyEmail))
    await user.click(
      await screen.findByRole('button', {
        name: code.send,
      }),
    )
    await user.type(
      await screen.findByRole('textbox', {
        name: code.code,
      }),
      '000000',
    )

    expect(
      await screen.findByText(messages.iam.errors.verification_failed),
    ).toBeDefined()
    expect(screen.queryByText(copy.emailVerified)).toBeNull()
  })

  it('says a send that failed unexpectedly in a toast, and reports it', async () => {
    const user = userEvent.setup()

    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    send.mockRejectedValue(apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'))

    mount(
      makeUserProfile({
        email_verified: false,
      }),
    )

    await user.click(verifyButton(copy.verifyEmail))
    await user.click(
      await screen.findByRole('button', {
        name: code.send,
      }),
    )

    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(copy.notSent, {
        description: messages.app.errors.service_unavailable,
      })
    })
    expect(console.error).toHaveBeenCalled()
  })

  it('closes the dialog when the person leaves before typing anything', async () => {
    const user = userEvent.setup()

    mount(
      makeUserProfile({
        email_verified: false,
      }),
    )

    await user.click(verifyButton(copy.verifyEmail))
    await screen.findByRole('dialog')
    await user.keyboard('{Escape}')

    await vi.waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount(makeUserProfile())

    expect(await axe(container)).toHaveNoViolations()
  })
})
