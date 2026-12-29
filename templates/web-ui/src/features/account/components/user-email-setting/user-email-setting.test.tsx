// turystack:file-if email_proof
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import {
  apiFailure,
  renderWithProviders,
} from '@turystack/react-testing'
import { toast } from '@turystack/react-ui'

import { makeCodeDispatch } from '@/support/test/fixtures/code-dispatch.js'
import type { ApplicationCodeDispatch } from '@/ui/application-code-verification/application-code-verification.types.js'
import { UserEmailSetting } from '@/features/account/components/user-email-setting/user-email-setting.js'
import { reportError } from '@/support/report-error/report-error.js'
import { messages } from '@/support/test/messages.js'
import { SHIPPED_PERMISSION_KEYS } from '@/support/shipped-permissions/shipped-permissions.constants.js'

vi.mock('@/support/report-error/report-error.js', () => ({
  reportError: vi.fn(),
}))

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const request = vi.fn(
  () => new Promise<ApplicationCodeDispatch>(() => undefined),
)
const confirm = vi.fn(() => new Promise<unknown>(() => undefined))

const copy = messages.iam.profile.email
const code = messages.app.codeVerification
const details = messages.iam.profile.details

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

function mount() {
  return renderWithProviders(
    <UserEmailSetting
      audience="__ROLE_APP__"
      email="ana@acme.test"
      onConfirmEmailChange={confirm}
      onRequestEmailChange={request}
    />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )
}

async function askForCode(email = 'ana.nova@acme.test') {
  const user = userEvent.setup()

  await user.click(
    screen.getByRole('button', {
      name: details.changeOf.replace('{field}', details.email),
    }),
  )

  const dialog = await screen.findByRole('dialog', {
    name: copy.title,
  })

  await user.type(
    within(dialog).getByRole('textbox', {
      name: copy.newLabel,
    }),
    email,
  )
  await user.click(
    within(dialog).getByRole('button', {
      name: code.send,
    }),
  )

  return {
    dialog,
    user,
  }
}

describe('UserEmailSetting', () => {
  it('reads the address as a row with a Change on the right, no field open', () => {
    mount()

    expect(screen.getByText('ana@acme.test')).toBeDefined()
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('sends a code to the new address, then moves the account with it and says so in the dialog', async () => {
    request.mockResolvedValue(makeCodeDispatch())
    confirm.mockResolvedValue(undefined)

    mount()

    const { dialog, user } = await askForCode()

    await vi.waitFor(() => {
      expect(request).toHaveBeenCalledWith({
        email: 'ana.nova@acme.test',
      })
    })
    expect(await within(dialog).findByText(code.sentTo)).toBeDefined()
    expect(within(dialog).getByText('ana.nova@acme.test')).toBeDefined()
    await user.type(
      within(dialog).getByRole('textbox', {
        name: code.code,
      }),
      '482913',
    )

    await vi.waitFor(() => {
      expect(confirm).toHaveBeenCalledWith({
        code: '482913',
        email: 'ana.nova@acme.test',
      })
    })
    expect(await within(dialog).findByText(copy.saved)).toBeDefined()
    expect(within(dialog).getByText(copy.savedDescription)).toBeDefined()
    expect(toast.success).not.toHaveBeenCalled()
  })

  it('lists what moving the account changes, under the new address', async () => {
    const user = userEvent.setup()

    mount()
    await user.click(
      screen.getByRole('button', {
        name: details.changeOf.replace('{field}', details.email),
      }),
    )

    const dialog = within(
      await screen.findByRole('dialog', {
        name: copy.title,
      }),
    )

    expect(dialog.getByText(copy.highlights.signIn)).toBeDefined()
    expect(dialog.getByText(copy.highlights.notices)).toBeDefined()
    // turystack:if email_required
    expect(dialog.getByText(copy.highlights.previous)).toBeDefined()
    // turystack:end
  })

  it('refuses an address that is not one, without asking the API', async () => {
    mount()

    await askForCode('not-an-address')

    expect(await screen.findByText(copy.invalid)).toBeDefined()
    expect(request).not.toHaveBeenCalled()
  })

  it('keeps the dialog on the address with the refusal of the API in it', async () => {
    request.mockRejectedValue(
      apiFailure(400, 'iam.email_unchanged', 'Unchanged'),
    )

    mount()

    const { dialog } = await askForCode('ana@acme.test')

    expect(
      await within(dialog).findByText(messages.iam.errors.email_unchanged),
    ).toBeDefined()
    expect(
      within(dialog).getByRole('textbox', {
        name: copy.newLabel,
      }),
    ).toBeDefined()
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('shows a refused code in the dialog, in its words', async () => {
    request.mockResolvedValue(makeCodeDispatch())
    confirm.mockRejectedValue(apiFailure(409, 'iam.email_taken', 'Taken'))

    mount()

    const { dialog, user } = await askForCode()

    await user.type(
      await within(dialog).findByRole('textbox', {
        name: code.code,
      }),
      '482913',
    )

    expect(
      await within(dialog).findByText(messages.iam.errors.email_taken),
    ).toBeDefined()
  })

  it('reports a failure nobody expected and says it in a toast', async () => {
    const failure = apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable')

    request.mockRejectedValue(failure)

    mount()
    await askForCode()

    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(copy.notSent, {
        description: messages.app.errors.service_unavailable,
      })
    })
    expect(reportError).toHaveBeenCalledWith(failure)
  })

  it('has no accessibility violations, on the code step @axe-clean', async () => {
    request.mockResolvedValue(makeCodeDispatch())

    mount()

    const { dialog } = await askForCode()

    await within(dialog).findByRole('textbox', {
      name: code.code,
    })

    expect(await axe(dialog)).toHaveNoViolations()
  })

  it('stays on screen, inert, for a person without the permission @denial-visible', () => {
    renderWithProviders(
      <UserEmailSetting
        audience="__ROLE_APP__"
        email="ana@acme.test"
        onConfirmEmailChange={confirm}
        onRequestEmailChange={request}
      />,
    )

    expect(
      screen
        .getByRole('button', {
          name: details.changeOf.replace('{field}', details.email),
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')
  })
})
