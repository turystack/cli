// turystack:file-if !company_invite_only
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import { toast } from '@turystack/react-ui'

import { OrganizationCreateForm } from './organization-create-form'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { createOrganization } from '@/~sdk/organization/create-organization'
import messages from '@/i18n/__BASE_LOCALE__/index'

const create = vi.fn()

answerWith(createOrganization, create)

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.iam.organization
const onCreated = vi.fn(() => Promise.resolve())

function mount() {
  renderWithProviders(
    <OrganizationCreateForm
      onCancel={vi.fn()}
      onCreated={onCreated}
      onDirtyChange={vi.fn()}
    />,
  )
}

async function submit(name: string) {
  const user = userEvent.setup()

  if (name) {
    await user.type(
      screen.getByRole('textbox', {
        name: copy.name,
      }),
      name,
    )
  }

  await user.click(
    screen.getByRole('button', {
      name: copy.create,
    }),
  )
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('OrganizationCreateForm', () => {
  it('founds the organization named, and hands it up', async () => {
    const created = {
      current: false,
      name: 'Rota Sul',
      organization_id: 'org_00UTbSCJ702uW0G0DigW4WMC',
      role: {
        key: 'owner',
        name: 'Owner',
        role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
      },
      slug: 'rota-sul',
      // turystack:if workspaces
      workspace_mode: 'single',
      // turystack:end
    }

    create.mockResolvedValue(created)
    mount()
    await submit('Rota Sul')

    await vi.waitFor(() => {
      expect(onCreated).toHaveBeenCalledWith(created)
    })
  })

  it('asks for a name before asking the API', async () => {
    mount()
    await submit('')

    expect(await screen.findByText(copy.nameRequired)).toBeDefined()
    expect(create).not.toHaveBeenCalled()
  })

  it('says a refusal above the form, in its words', async () => {
    create.mockRejectedValue(apiFailure(403, 'access.forbidden', 'Forbidden'))
    mount()
    await submit('Rota Sul')

    expect(
      await screen.findByText(messages.access.errors.forbidden),
    ).toBeDefined()
  })

  it('reports a failure nobody expected, in a toast', async () => {
    create.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )
    mount()
    await submit('Rota Sul')

    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(copy.notCreated, {
        description: messages.app.errors.service_unavailable,
      })
    })
  })
})
