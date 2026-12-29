import { screen } from '@testing-library/react'
import { SmartphoneIcon } from '@turystack/react-icons'
import { Badge, Button } from '@turystack/react-ui'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'
import { renderWithProviders } from '@turystack/react-testing'

import { ApplicationSettingRow } from '@/ui/application-setting-row/application-setting-row.js'

describe('ApplicationSettingRow', () => {
  it('shows the mark, the name over what it holds, the status and the action', () => {
    renderWithProviders(
      <ApplicationSettingRow
        action={<Button size="sm">Change</Button>}
        description="Added a month ago"
        icon={<SmartphoneIcon size={16} />}
        label="Mobile"
        status={<Badge size="sm">New</Badge>}
      />,
    )

    expect(screen.getByText('Mobile')).toBeDefined()
    expect(screen.getByText('Added a month ago')).toBeDefined()
    expect(screen.getByText('New')).toBeDefined()
    expect(
      screen.getByRole('button', {
        name: 'Change',
      }),
    ).toBeDefined()
  })

  it('leaves the description line out when there is nothing to say', async () => {
    const { container } = renderWithProviders(
      <ApplicationSettingRow
        icon={<SmartphoneIcon size={16} />}
        label="Mobile"
      />,
    )

    expect(screen.getByText('Mobile')).toBeDefined()
    expect(container.textContent).toBe('Mobile')
    expect(await axe(container)).toHaveNoViolations()
  })
})
