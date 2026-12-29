import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import { toast } from '@turystack/react-ui'

import { makeOrganization } from '@/support/test/fixtures/platform'

import { OrganizationReinstatement } from './organization-reinstatement'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { reinstateOrganization } from '@/~sdk/organization/reinstate-organization'
import messages from '@/i18n/__BASE_LOCALE__/index'

const reinstate = vi.fn()

answerWith(reinstateOrganization, reinstate)

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.iam.organizations
const organization = makeOrganization({
  status: 'suspended',
})

function mount() {
  return renderWithProviders(
    <OrganizationReinstatement
      onClose={vi.fn()}
      open
      organization={organization}
    />,
  )
}

async function confirm() {
  const dialog = await screen.findByRole('alertdialog')

  await userEvent.setup().click(
    within(dialog).getByRole('button', {
      name: copy.reinstate,
    }),
  )

  return dialog
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('OrganizationReinstatement', () => {
  it('opens the organization again once confirmed', async () => {
    reinstate.mockResolvedValue(makeOrganization())

    mount()
    await confirm()

    await vi.waitFor(() => {
      expect(reinstate).toHaveBeenCalledWith({
        organization_id: organization.organization_id,
      })
    })
    expect(toast.success).toHaveBeenCalledWith(
      copy.reinstatedNotice.replace('{name}', organization.name),
    )
  })

  it('keeps the dialog open with a refusal, in its words', async () => {
    reinstate.mockRejectedValue(
      apiFailure(409, 'iam.organization_not_suspended', 'Refused'),
    )

    mount()

    const dialog = await confirm()

    expect(
      await within(dialog).findByText(
        messages.iam.errors.organization_not_suspended,
      ),
    ).toBeDefined()
    expect(console.error).not.toHaveBeenCalled()
  })

  it('reports a failure nobody expected', async () => {
    reinstate.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )

    mount()
    await confirm()

    await vi.waitFor(() => {
      expect(console.error).toHaveBeenCalled()
    })
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { baseElement } = mount()

    await screen.findByRole('alertdialog')

    expect(await axe(baseElement)).toHaveNoViolations()
  })
})
