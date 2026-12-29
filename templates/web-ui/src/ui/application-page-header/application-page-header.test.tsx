import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '@turystack/react-testing'
import { UsersIcon } from '@turystack/react-icons'
import { Button } from '@turystack/react-ui'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { ApplicationPageHeader } from '@/ui/application-page-header/application-page-header.js'

describe('ApplicationPageHeader', () => {
  it('marks the title with the page icon, beside what the page holds and its action', () => {
    renderWithProviders(
      <ApplicationPageHeader
        action={<Button>Invite</Button>}
        description="Who works here"
        icon={<span>the page mark</span>}
        title="Members"
      />,
    )

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Members',
      }),
    ).toBeDefined()
    expect(screen.getByText('the page mark')).toBeDefined()
    expect(screen.getByText('Who works here')).toBeDefined()
    expect(
      screen.getByRole('button', {
        name: 'Invite',
      }),
    ).toBeDefined()
  })

  it('leads a detail page back to its list, keeping the icon', async () => {
    const onBack = vi.fn()

    renderWithProviders(
      <ApplicationPageHeader
        back={{
          label: 'People',
          onClick: onBack,
        }}
        eyebrow="Person"
        icon={<span>the page mark</span>}
        title="Ana Ribeiro"
      />,
    )

    await userEvent.setup().click(
      screen.getByRole('button', {
        name: /People/u,
      }),
    )

    expect(onBack).toHaveBeenCalled()
    expect(screen.getByText('the page mark')).toBeDefined()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = renderWithProviders(
      <ApplicationPageHeader
        icon={<UsersIcon size={16} />}
        title="Members"
      />,
    )

    expect(await axe(container)).toHaveNoViolations()
  })
})
