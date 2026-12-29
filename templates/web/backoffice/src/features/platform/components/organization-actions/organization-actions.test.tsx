import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import { makeOrganization } from '@/support/test/fixtures/platform'

import { OrganizationActions } from './organization-actions'
import messages from '@/i18n/__BASE_LOCALE__/index'

const copy = messages.iam.organizations

async function open(
  row = makeOrganization(),
  permissions: PermissionId[] = [
    'backoffice:organization.reinstate',
    'backoffice:organization.suspend',
  ],
) {
  const onView = vi.fn()
  const user = userEvent.setup()
  const view = renderWithProviders(
    <OrganizationActions onView={onView} organization={row} />,
    {
      permissions,
    },
  )

  await user.click(
    screen.getByRole('button', {
      name: messages.app.actions.optionsOf.replace('{name}', row.name),
    }),
  )

  return {
    ...view,
    onView,
    row,
    user,
  }
}

function item(name: string) {
  return screen.findByRole('menuitem', {
    name,
  })
}

describe('OrganizationActions', () => {
  it('suspends an active organization, through its confirmation', async () => {
    const { user } = await open()

    await user.click(await item(copy.suspend))

    expect(await screen.findByRole('alertdialog')).toBeDefined()
  })

  it('reopens a suspended one, through its confirmation', async () => {
    const { user } = await open(
      makeOrganization({
        status: 'suspended',
      }),
    )

    await user.click(await item(copy.reinstate))

    expect(await screen.findByRole('alertdialog')).toBeDefined()
  })

  it('keeps suspending on screen, inert, without the permission @denial-visible', async () => {
    await open(makeOrganization(), [])

    expect((await item(copy.suspend)).getAttribute('aria-disabled')).toBe(
      'true',
    )
  })

  it('never suspends the platform’s own organization @denial-visible', async () => {
    const organization = makeOrganization()

    await open({
      ...organization,
      can: {
        ...organization.can,
        suspend: {
          allowed: false,
          reason: 'iam.platform_always_active',
        },
      },
      kind: 'platform',
    })

    expect(await item(messages.app.actions.viewDetails)).toBeDefined()
    expect(
      screen.queryByRole('menuitem', {
        name: copy.suspend,
      }),
    ).toBeNull()
  })

  it('opens with View details, and hands the row up to be shown', async () => {
    const { onView, row, user } = await open()
    const items = await screen.findAllByRole('menuitem')

    expect(items[0]?.textContent).toBe(messages.app.actions.viewDetails)

    await user.click(
      screen.getByRole('menuitem', {
        name: messages.app.actions.viewDetails,
      }),
    )

    expect(onView).toHaveBeenCalledWith(row)
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = await open()

    await screen.findAllByRole('menuitem')

    expect(await axe(container)).toHaveNoViolations()
  })
})
