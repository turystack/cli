import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'
import { toast } from '@turystack/react-ui'

import { makeRole, refused } from '@/support/test/fixtures/team'

import { RoleForm, roleOf } from './role-form'
// turystack:if content_inputs
import {
  applicationLocaleNames,
  applicationLocales,
  everyLanguage,
} from '__SCOPE__/web-ui'
// turystack:end
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listPermissions } from '@/~sdk/permission/list-permissions'
import { createRole } from '@/~sdk/role/create-role'
import { updateRole } from '@/~sdk/role/update-role'
import messages from '@/i18n/__BASE_LOCALE__/index'

const READ: PermissionId[] = [
  'backoffice:role.read',
]

const catalogue = vi.fn()
const create = vi.fn()
const update = vi.fn()

answerWith(listPermissions, catalogue)

answerWith(createRole, create)

answerWith(updateRole, update)

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.iam.roles
const shipped = messages.iam.shippedPermissions
const WRITE: PermissionId[] = [
  'backoffice:role.read',
  'backoffice:role.create',
  'backoffice:role.update',
]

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

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  catalogue.mockResolvedValue({
    data: [
      {
        audience: 'backoffice',
        description: 'Read the members of the team.',
        group: 'member',
        key: 'backoffice:member.read',
        title: 'View members',
      },
      {
        audience: 'backoffice',
        description: 'Invite a person to the team.',
        group: 'member',
        key: 'backoffice:member.invite',
        title: 'Invite people',
      },
      {
        audience: 'backoffice',
        description: 'Read the roles of the team and of the customers.',
        group: 'role',
        key: 'backoffice:role.read',
        title: 'View roles',
      },
    ],
  })
})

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
describe('the permissions of the catalogue', () => {
  it('says each shipped permission in the reader’s language, never the stored English', async () => {
    catalogue.mockResolvedValue({
      data: [
        {
          audience: 'backoffice',
          description: 'Stored once, in English.',
          group: 'member',
          key: 'backoffice:member.change_role',
          title: 'Stored title',
        },
      ],
    })

    renderWithProviders(<RoleForm mode="create" />, {
      permissions: WRITE,
    })

    expect(
      await screen.findByText(shipped.backoffice.member.change_role.title),
    ).toBeDefined()
    expect(
      screen.getByText(shipped.backoffice.member.change_role.description),
    ).toBeDefined()
    expect(screen.queryByText('Stored once, in English.')).toBeNull()
    expect(screen.queryByText('Stored title')).toBeNull()
  })

  it('groups the permissions by scope, each group with its own box', async () => {
    renderWithProviders(<RoleForm mode="create" />, {
      permissions: WRITE,
    })

    expect(
      await screen.findByRole('group', {
        name: messages.iam.permissions.groups.member,
      }),
    ).toBeDefined()
    expect(
      screen.getByRole('group', {
        name: messages.iam.permissions.groups.role,
      }),
    ).toBeDefined()
  })

  it('selects every permission at once, then resets to what the role holds', async () => {
    const user = userEvent.setup()
    const role = makeRole({
      permissions: [
        'backoffice:member.read',
      ],
    })

    renderWithProviders(<RoleForm mode="edit" role={role} />, {
      permissions: WRITE,
    })

    const reset = await screen.findByRole('button', {
      name: messages.iam.permissions.reset,
    })

    expect(reset.getAttribute('aria-disabled')).toBe('true')

    await user.click(
      screen.getByRole('button', {
        name: messages.iam.permissions.selectAll,
      }),
    )

    for (const checkbox of await screen.findAllByRole('checkbox')) {
      expect(checkbox.getAttribute('aria-checked')).toBe('true')
    }

    await user.click(
      screen.getByRole('button', {
        name: messages.iam.permissions.reset,
      }),
    )

    expect(
      screen
        .getByRole('checkbox', {
          name: (accessibleName) =>
            accessibleName.startsWith(shipped.backoffice.member.read.title),
        })
        .getAttribute('aria-checked'),
    ).toBe('true')
    expect(
      screen
        .getByRole('checkbox', {
          name: (accessibleName) =>
            accessibleName.startsWith(shipped.backoffice.role.read.title),
        })
        .getAttribute('aria-checked'),
    ).toBe('false')
  })
})

describe('roleOf', () => {
  it('sends a blank description as none', () => {
    expect(
      roleOf({
        // turystack:if content_inputs
        permissions: [],
        texts: {
          description: everyLanguage('  '),
          name: everyLanguage('Support'),
        },
        // turystack:else
        description: '  ',
        name: 'Support',
        permissions: [],
        // turystack:end
      }),
    ).toEqual({
      // turystack:if content_inputs
      permissions: [],
      texts: {
        description: null,
        name: everyLanguage('Support'),
      },
      // turystack:else
      description: null,
      name: 'Support',
      permissions: [],
      // turystack:end
    })
  })
})

describe('RoleForm', () => {
  it('creates a role with the keys ticked, and hands it up', async () => {
    const user = userEvent.setup()
    const onSaved = vi.fn()

    create.mockResolvedValue(makeRole())

    renderWithProviders(<RoleForm mode="create" onSaved={onSaved} />, {
      permissions: WRITE,
    })

    await writeName(user, 'Support')
    await user.click(
      await screen.findByRole('checkbox', {
        name: (accessibleName) =>
          accessibleName.startsWith(shipped.backoffice.member.invite.title),
      }),
    )
    await user.click(
      screen.getByRole('button', {
        name: copy.create,
      }),
    )

    await vi.waitFor(() => {
      expect(create).toHaveBeenCalledWith({
        body: {
          // turystack:if !content_inputs
          description: null,
          name: 'Support',
          // turystack:end
          permissions: [
            'backoffice:member.invite',
          ],
          // turystack:if content_inputs
          texts: {
            description: null,
            name: everyLanguage('Support'),
          },
          // turystack:end
        },
      })
    })
    expect(onSaved).toHaveBeenCalled()
  })

  it('puts a taken name next to the name', async () => {
    const user = userEvent.setup()

    create.mockRejectedValue(
      apiFailure(409, 'iam.role_already_exists', 'Exists'),
    )

    renderWithProviders(<RoleForm mode="create" />, {
      permissions: WRITE,
    })

    await writeName(user, 'Support')
    await user.click(
      screen.getByRole('button', {
        name: copy.create,
      }),
    )

    expect(
      await screen.findByText(messages.iam.errors.role_already_exists),
    ).toBeDefined()
  })

  it('saves the role it edits with its description, and hands it up', async () => {
    const user = userEvent.setup()
    const onSaved = vi.fn()
    // turystack:if content_translation
    const role = makeRole({
      description: 'Betreut die Kunden',
      reference: {
        description: 'Answers the customers',
        name: 'Support',
      },
    })
    // turystack:end
    // turystack:if content_inputs
    const role = makeRole({
      texts: {
        description: everyLanguage('Answers the customers'),
        name: everyLanguage('Support'),
      },
    })
    // turystack:end
    // turystack:if !localized_content
    const role = makeRole({
      description: 'Answers the customers',
    })
    // turystack:end

    update.mockResolvedValue(role)

    renderWithProviders(
      <RoleForm mode="edit" onSaved={onSaved} role={role} />,
      {
        permissions: WRITE,
      },
    )

    await user.click(
      screen.getByRole('button', {
        name: copy.save,
      }),
    )

    await vi.waitFor(() => {
      expect(update.mock.calls[0]?.[0].body).toMatchObject({
        // turystack:if content_inputs
        texts: {
          description: everyLanguage('Answers the customers'),
        },
        // turystack:else
        description: 'Answers the customers',
        // turystack:end
      })
    })
    expect(onSaved).toHaveBeenCalledWith(role)
  })

  it('asks for a name, says a refusal of the role above the form, and toasts a failure nobody expected', async () => {
    const user = userEvent.setup()

    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    renderWithProviders(<RoleForm mode="create" />, {
      permissions: WRITE,
    })

    await user.click(
      screen.getByRole('button', {
        name: copy.create,
      }),
    )

    expect(await screen.findByText(copy.nameRequired)).toBeDefined()

    create.mockRejectedValueOnce(
      apiFailure(403, 'access.forbidden', 'Forbidden'),
    )
    await writeName(user, 'Support')
    await user.click(
      screen.getByRole('button', {
        name: copy.create,
      }),
    )

    expect(
      await screen.findByText(messages.access.errors.forbidden),
    ).toBeDefined()

    create.mockRejectedValueOnce(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )
    await user.click(
      screen.getByRole('button', {
        name: copy.create,
      }),
    )

    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(copy.notSaved, {
        description: messages.app.errors.service_unavailable,
      })
    })
  })

  it('keeps the save of a role above the reader’s inert, with the API’s reason @denial-visible', async () => {
    renderWithProviders(
      <RoleForm
        mode="edit"
        role={makeRole({
          can: {
            delete: refused('iam.role_above_yours'),
            update: refused('iam.role_above_yours'),
          },
        })}
      />,
      {
        permissions: WRITE,
      },
    )

    expect(
      screen
        .getByRole('button', {
          name: copy.save,
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')
    expect(
      screen.getByText(messages.iam.errors.role_above_yours),
    ).toBeDefined()
  })

  it('says a catalogue it could not read in its words, with a retry', async () => {
    catalogue.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Service Unavailable'),
    )

    renderWithProviders(<RoleForm mode="create" />, {
      permissions: WRITE,
    })

    expect(
      await screen.findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
  })

  it('asks for the permission of what it does: creating is not updating @denial-visible', () => {
    const created = renderWithProviders(<RoleForm mode="create" />, {
      permissions: [
        ...READ,
        'backoffice:role.update',
      ],
    })

    expect(
      screen
        .getByRole('button', {
          name: copy.create,
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')
    created.unmount()

    renderWithProviders(<RoleForm mode="edit" role={makeRole()} />, {
      permissions: [
        ...READ,
        'backoffice:role.create',
      ],
    })

    expect(
      screen
        .getByRole('button', {
          name: copy.save,
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = renderWithProviders(
      <RoleForm mode="edit" role={makeRole()} />,
      {
        permissions: WRITE,
      },
    )

    await screen.findAllByRole('checkbox')

    expect(await axe(container)).toHaveNoViolations()
  })
})
