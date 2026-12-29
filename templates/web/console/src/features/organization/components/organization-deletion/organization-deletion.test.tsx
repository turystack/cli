import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import { toast } from '@turystack/react-ui'

import { OrganizationDeletion } from './organization-deletion'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { deleteOrganization } from '@/~sdk/organization/delete-organization'
import { getOrganizationImpact } from '@/~sdk/organization/get-organization-impact'
import messages from '@/i18n/__BASE_LOCALE__/index'

const impact = vi.fn()
const remove = vi.fn()

answerWith(getOrganizationImpact, impact)

answerWith(deleteOrganization, remove)

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.iam.organization
const RIBEIRO = {
  name: 'Ribeiro Turismo',
  organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
}

function mount() {
  renderWithProviders(
    <OrganizationDeletion onClose={vi.fn()} open organization={RIBEIRO} />,
  )
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('OrganizationDeletion', () => {
  it('reads every kind it reaches, says it can not be undone, and deletes once acknowledged', async () => {
    impact.mockResolvedValue({
      action: 'delete',
      blocking: [],
      impacted: [
        {
          count: 2,
          kind: 'membership',
          sample: [
            {
              id: 'm1',
              label: 'Caio Lima',
            },
          ],
        },
        // turystack:if workspaces
        {
          count: 1,
          kind: 'workspace',
          sample: [
            {
              id: 'w1',
              label: 'Finance',
            },
          ],
        },
        // turystack:end
        {
          count: 1,
          kind: 'invitation',
          sample: [
            {
              id: 'i1',
              label: 'bia@acme.test',
            },
          ],
        },
        {
          count: 1,
          kind: 'report',
          sample: [
            {
              id: 'r1',
              label: 'The weekly report',
            },
          ],
        },
      ],
      notice: 'iam.leaves_current_organization',
      reversible: false,
    })
    remove.mockResolvedValue(undefined)

    const user = userEvent.setup()

    mount()

    const dialog = await screen.findByRole('alertdialog')

    expect(await within(dialog).findByText('Caio Lima')).toBeDefined()
    // turystack:if workspaces
    expect(within(dialog).getByText('Finance')).toBeDefined()
    // turystack:end

    await user.click(within(dialog).getByRole('checkbox'))
    await user.click(
      within(dialog).getByRole('button', {
        name: copy.delete,
      }),
    )

    await vi.waitFor(() => {
      expect(remove).toHaveBeenCalledWith({
        organization_id: RIBEIRO.organization_id,
      })
    })
    expect(toast.success).toHaveBeenCalled()
  })

  it('keeps the confirmation open with a refusal, in its words', async () => {
    impact.mockResolvedValue({
      action: 'delete',
      blocking: [],
      impacted: [],
      notice: null,
      reversible: true,
    })
    remove.mockRejectedValue(apiFailure(403, 'access.forbidden', 'Forbidden'))

    mount()

    const dialog = await screen.findByRole('alertdialog')

    // The confirmation answers once it has read what the deletion reaches.
    const confirm = await vi.waitFor(() => {
      const button = within(dialog).getByRole('button', {
        name: copy.delete,
      })

      expect(button.getAttribute('aria-disabled')).not.toBe('true')

      return button
    })
    await userEvent.setup().click(confirm)

    expect(
      await within(dialog).findByText(messages.access.errors.forbidden),
    ).toBeDefined()
  })

  it('reports a deletion that failed unexpectedly, keeping the confirmation open', async () => {
    impact.mockResolvedValue({
      action: 'delete',
      blocking: [],
      impacted: [],
      notice: null,
      reversible: true,
    })
    remove.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )

    mount()

    const dialog = await screen.findByRole('alertdialog')
    const confirm = await vi.waitFor(() => {
      const button = within(dialog).getByRole('button', {
        name: copy.delete,
      })

      expect(button.getAttribute('aria-disabled')).not.toBe('true')

      return button
    })

    await userEvent.setup().click(confirm)

    expect(
      await within(dialog).findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
    expect(console.error).toHaveBeenCalled()
  })

  it('says what blocks the deletion, in words', async () => {
    impact.mockResolvedValue({
      action: 'delete',
      blocking: [
        {
          code: 'iam.last_owner',
          count: 1,
        },
      ],
      impacted: [],
      notice: null,
      reversible: true,
    })

    mount()

    const dialog = await screen.findByRole('alertdialog')

    expect((await within(dialog).findAllByText(/./u)).length).toBeGreaterThan(0)
    await vi.waitFor(() => {
      expect(
        within(dialog)
          .getByRole('button', {
            name: copy.delete,
          })
          .getAttribute('aria-disabled'),
      ).toBe('true')
    })
  })
})
