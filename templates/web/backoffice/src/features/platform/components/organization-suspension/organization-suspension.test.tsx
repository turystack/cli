import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import { toast } from '@turystack/react-ui'

import { makeOrganization } from '@/support/test/fixtures/platform'

import { OrganizationSuspension } from './organization-suspension'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { getOrganizationImpact } from '@/~sdk/organization/get-organization-impact'
import { suspendOrganization } from '@/~sdk/organization/suspend-organization'
import messages from '@/i18n/__BASE_LOCALE__/index'

const impact = vi.fn()
const suspend = vi.fn()

answerWith(getOrganizationImpact, impact)

answerWith(suspendOrganization, suspend)

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.iam.organizations
const organization = makeOrganization()

const REACH = {
  action: 'suspend',
  blocking: [],
  impacted: [
    {
      count: 1,
      kind: 'membership',
      sample: [
        {
          id: 'mbr_1',
          label: 'Caio Lima',
        },
      ],
    },
  ],
  notice: null,
  reversible: true,
}

function mount() {
  return renderWithProviders(
    <OrganizationSuspension
      onClose={vi.fn()}
      open
      organization={organization}
    />,
  )
}

async function confirm() {
  const dialog = await screen.findByRole('alertdialog')
  // The confirmation answers once it has read whom the suspension reaches.
  const button = await vi.waitFor(() => {
    const found = within(dialog).getByRole('button', {
      name: copy.suspend,
    })

    expect(found.getAttribute('aria-disabled')).not.toBe('true')

    return found
  })

  await userEvent.setup().click(button)

  return dialog
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('OrganizationSuspension', () => {
  it('shows who loses access, and suspends once confirmed', async () => {
    impact.mockResolvedValue(REACH)
    suspend.mockResolvedValue(
      makeOrganization({
        status: 'suspended',
      }),
    )

    mount()

    expect(await screen.findByText('Caio Lima')).toBeDefined()

    await confirm()

    await vi.waitFor(() => {
      expect(suspend).toHaveBeenCalledWith({
        organization_id: organization.organization_id,
      })
    })
    expect(impact).toHaveBeenCalledWith({
      action: 'suspend',
      organization_id: organization.organization_id,
    })
    expect(toast.success).toHaveBeenCalledWith(
      copy.suspendedNotice.replace('{name}', organization.name),
    )
  })

  it('stays inert while something blocks it, and says what @denial-visible', async () => {
    impact.mockResolvedValue({
      ...REACH,
      blocking: [
        {
          code: 'iam.organization_already_suspended',
          count: 1,
        },
      ],
      impacted: [],
    })

    mount()

    const dialog = await screen.findByRole('alertdialog')

    expect(
      (
        await within(dialog).findAllByText(
          messages.iam.errors.organization_already_suspended,
        )
      ).length,
    ).toBeGreaterThan(0)
    expect(
      within(dialog)
        .getByRole('button', {
          name: copy.suspend,
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')
  })

  it.each([
    [
      409,
      'iam.organization_already_suspended',
      messages.iam.errors.organization_already_suspended,
    ],
    [
      409,
      'iam.platform_always_active',
      messages.iam.errors.platform_always_active,
    ],
  ])(
    'keeps the dialog open with a %s %s, in its words',
    async (status, code, words) => {
      impact.mockResolvedValue(REACH)
      suspend.mockRejectedValue(apiFailure(status, code, 'Refused'))

      mount()

      const dialog = await confirm()

      expect(await within(dialog).findByText(words)).toBeDefined()
      expect(console.error).not.toHaveBeenCalled()
    },
  )

  it('reports a failure nobody expected', async () => {
    impact.mockResolvedValue(REACH)
    suspend.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )

    mount()

    const dialog = await confirm()

    expect(
      await within(dialog).findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
    expect(console.error).toHaveBeenCalled()
  })

  it('has no accessibility violations @axe-clean', async () => {
    impact.mockResolvedValue(REACH)

    const { baseElement } = mount()

    await screen.findByText('Caio Lima')

    expect(await axe(baseElement)).toHaveNoViolations()
  })
})
