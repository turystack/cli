import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
// turystack:if content_inputs
import { beforeEach, describe, expect, it, vi } from 'vitest'
// turystack:else
import { describe, expect, it, vi } from 'vitest'
// turystack:end
import { axe } from 'vitest-axe'

import { renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import {
  makeOrganization,
  makePermission,
  makeRole,
  pageOf,
} from '@/support/test/fixtures/platform'

import { RoleForm } from './role-form'
// turystack:if content_inputs
import {
  applicationLocaleNames,
  applicationLocales,
  everyLanguage,
} from '__SCOPE__/web-ui'
// turystack:end
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listOrganizations } from '@/~sdk/organization/list-organizations'
import { listPermissions } from '@/~sdk/permission/list-permissions'
import { createRole } from '@/~sdk/role/create-role'
import { updateRole } from '@/~sdk/role/update-role'
import type { PeopleKind } from '@/features/platform/support/platform/platform.types'
import messages from '@/i18n/__BASE_LOCALE__/index'

const READ: PermissionId[] = [
  'backoffice:organization.read',
  'backoffice:role.read',
]

const create = vi.fn()
const update = vi.fn()

answerWith(createRole, create)

answerWith(updateRole, update)

answerWith(listPermissions, () =>
  Promise.resolve({
    data: [
      makePermission(),
      makePermission({
        audience: 'backoffice',
        description: 'Read every person on the platform.',
        group: 'user',
        key: 'backoffice:user.read',
        title: 'View people',
      }),
    ],
  }),
)

answerWith(listOrganizations, () =>
  Promise.resolve(
    pageOf([
      makeOrganization({
        name: 'Acme Viagens',
      }),
    ]),
  ),
)

const copy = messages.iam.roles
const shipped = messages.iam.shippedPermissions

function mount(kind: PeopleKind) {
  const onSaved = vi.fn()
  const view = renderWithProviders(
    <RoleForm kind={kind} mode="create" onSaved={onSaved} />,
    {
      permissions: [
        ...READ,
        'backoffice:role.create',
      ],
    },
  )

  return {
    ...view,
    onSaved,
  }
}

// turystack:if content_inputs
// Writes the name in every language of the product, one tab at a time.
async function writeName(
  user: ReturnType<typeof userEvent.setup>,
  text: string,
) {
  for (const locale of applicationLocales) {
    await user.click(
      screen.getByRole('tab', {
        name: applicationLocaleNames[locale],
      }),
    )
    await user.type(
      screen.getByRole('textbox', {
        name: copy.name,
      }),
      text,
    )
  }
}
// turystack:else
async function writeName(
  user: ReturnType<typeof userEvent.setup>,
  text: string,
) {
  await user.type(
    screen.getByRole('textbox', {
      name: copy.name,
    }),
    text,
  )
}
// turystack:end

// turystack:if content_inputs
// The language tabs measure themselves; jsdom has no ResizeObserver.
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      disconnect() {
        return undefined
      }

      observe() {
        return undefined
      }

      unobserve() {
        return undefined
      }
    },
  )
})

// turystack:end
describe('the role form of the customers', () => {
  it('offers the two scopes as cards, standard first, and only the console’s keys', async () => {
    mount('customer')

    expect(
      screen
        .getByRole('radio', {
          name: new RegExp(copy.standard, 'u'),
        })
        .getAttribute('aria-checked'),
    ).toBe('true')
    expect(
      screen.getByRole('radio', {
        name: new RegExp(copy.exclusive, 'u'),
      }),
    ).toBeDefined()
    expect(
      await screen.findByText(shipped.console.member.read.title),
    ).toBeDefined()
    expect(screen.queryByText(shipped.backoffice.user.read.title)).toBeNull()
  })

  it('writes a standard role for every customer, with no organization', async () => {
    const user = userEvent.setup()

    create.mockResolvedValue(makeRole())

    const { onSaved } = mount('customer')

    await writeName(user, 'Atendimento')
    await user.click(
      screen.getByRole('button', {
        name: copy.create,
      }),
    )

    await vi.waitFor(() => {
      expect(create).toHaveBeenCalledWith({
        body: {
          // turystack:if content_inputs
          kind: 'environment',
          organization_id: null,
          permissions: [],
          texts: {
            description: null,
            name: everyLanguage('Atendimento'),
          },
          // turystack:else
          description: null,
          kind: 'environment',
          name: 'Atendimento',
          organization_id: null,
          permissions: [],
          // turystack:end
        },
      })
    })
    expect(onSaved).toHaveBeenCalled()
  })

  it('asks which organization an exclusive role holds in, before writing it', async () => {
    const user = userEvent.setup()

    create.mockClear()
    mount('customer')

    await user.click(
      screen.getByRole('radio', {
        name: new RegExp(copy.exclusive, 'u'),
      }),
    )
    await writeName(user, 'Financeiro')
    await user.click(
      screen.getByRole('button', {
        name: copy.create,
      }),
    )

    expect(await screen.findByText(copy.organizationRequired)).toBeDefined()
    expect(create).not.toHaveBeenCalled()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount('customer')

    await screen.findByText(shipped.console.member.read.title)

    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('the role form of the team', () => {
  it('writes a team role with the backoffice’s keys, and no scope to choose', async () => {
    mount('platform')

    expect(screen.queryByRole('radio')).toBeNull()
    expect(
      await screen.findByText(shipped.backoffice.user.read.title),
    ).toBeDefined()
    expect(screen.queryByText(shipped.console.member.read.title)).toBeNull()
  })
})
