import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import { toast } from '@turystack/react-ui'

import { OrganizationForm } from './organization-form'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { updateOrganization } from '@/~sdk/organization/update-organization'
import type { Organization } from '@/~sdk/types/organization'
import messages from '@/i18n/__BASE_LOCALE__/index'

const update = vi.fn()

answerWith(updateOrganization, update)

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.iam.organization

const ORGANIZATION: Organization = {
  created_at: '2026-08-12T10:00:00.000Z',
  name: 'Ribeiro Turismo',
  organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
  slug: 'ribeiro-turismo',
  status: 'active',
  // turystack:if workspaces
  workspace_mode: 'multi',
  // turystack:end
}

const onSaved = vi.fn()

function mount() {
  return renderWithProviders(
    <OrganizationForm
      onCancel={vi.fn()}
      onDirtyChange={vi.fn()}
      onSaved={onSaved}
      organization={ORGANIZATION}
    />,
    {
      permissions: [
        'console:organization.update',
      ],
    },
  )
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('OrganizationForm', () => {
  it('starts from the organization as it is', () => {
    mount()

    expect(
      screen.getByRole('textbox', {
        name: copy.name,
      }),
    ).toHaveProperty('value', 'Ribeiro Turismo')
    expect(
      screen.getByRole('textbox', {
        name: copy.slug,
      }),
    ).toHaveProperty('value', 'ribeiro-turismo')
  })

  it('says a taken address under its field, the API’s refusal in its words', async () => {
    const user = userEvent.setup()

    update.mockRejectedValue(apiFailure(409, 'iam.slug_taken', 'Slug taken'))
    mount()

    await user.click(
      screen.getByRole('button', {
        name: copy.save,
      }),
    )

    expect(
      await screen.findByText(messages.iam.errors.slug_taken),
    ).toBeDefined()
  })

  it('saves the organization, and says so', async () => {
    const user = userEvent.setup()

    update.mockResolvedValue(ORGANIZATION)
    mount()

    await user.click(
      screen.getByRole('button', {
        name: copy.save,
      }),
    )

    await vi.waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(copy.saved)
      expect(onSaved).toHaveBeenCalled()
    })
  })

  it('says a failure nobody expected in a toast', async () => {
    const user = userEvent.setup()

    update.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )
    mount()

    await user.click(
      screen.getByRole('button', {
        name: copy.save,
      }),
    )

    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(copy.notSaved, {
        description: messages.app.errors.service_unavailable,
      })
    })
  })

  it('says a refusal of the whole change above the form, and asks for a name', async () => {
    const user = userEvent.setup()

    update.mockRejectedValue(apiFailure(403, 'access.forbidden', 'Forbidden'))
    mount()

    await user.click(
      screen.getByRole('button', {
        name: copy.save,
      }),
    )

    expect(
      await screen.findByText(messages.access.errors.forbidden),
    ).toBeDefined()

    await user.clear(
      screen.getByRole('textbox', {
        name: copy.name,
      }),
    )
    await user.click(
      screen.getByRole('button', {
        name: copy.save,
      }),
    )

    expect(await screen.findByText(copy.nameRequired)).toBeDefined()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    expect(await axe(container)).toHaveNoViolations()
  })
})
