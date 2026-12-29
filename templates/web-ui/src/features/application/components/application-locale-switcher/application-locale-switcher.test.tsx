import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@turystack/react-testing'

import {
  applicationBaseLocale,
  applicationLocaleNames,
  applicationLocales,
} from '@/support/application-locales/application-locales.constants.js'
import { ApplicationLocaleSwitcher } from '@/features/application/components/application-locale-switcher/application-locale-switcher.js'
import { messages } from '@/support/test/messages.js'

const other =
  applicationLocales.find((locale) => locale !== applicationBaseLocale) ??
  applicationBaseLocale

async function choose(name: string) {
  const user = userEvent.setup()

  await user.click(
    screen.getByRole('combobox', {
      name: messages.app.locale.label,
    }),
  )
  await user.click(
    await screen.findByRole('option', {
      name,
    }),
  )
}

describe('ApplicationLocaleSwitcher', () => {
  it('asks for the locale the person picked', async () => {
    const onChange = vi.fn()

    renderWithProviders(<ApplicationLocaleSwitcher onChange={onChange} />)
    await choose(applicationLocaleNames[other])

    expect(onChange).toHaveBeenCalledWith(other)
  })

  it('asks for nothing when the person picks the locale already on screen', async () => {
    const onChange = vi.fn()

    renderWithProviders(<ApplicationLocaleSwitcher onChange={onChange} />)
    await choose(applicationLocaleNames[applicationBaseLocale])

    expect(onChange).not.toHaveBeenCalled()
  })

  it('lets a locale be picked with nobody listening for it', async () => {
    renderWithProviders(<ApplicationLocaleSwitcher />)

    await expect(choose(applicationLocaleNames[other])).resolves.toBeUndefined()
  })

  it('selects nothing when the locale on screen is not one the repository ships', () => {
    renderWithProviders(<ApplicationLocaleSwitcher />, {
      locale: 'x-unshipped',
    })

    expect(
      screen.getByRole('combobox', {
        name: messages.app.locale.label,
      }).textContent,
    ).toContain(applicationLocaleNames[applicationBaseLocale])
  })

  /** what the switcher does not manage is the select's own, passed through. */
  it('passes on what it inherits from the select', () => {
    renderWithProviders(<ApplicationLocaleSwitcher disabled />)

    expect(
      screen
        .getByRole('combobox', {
          name: messages.app.locale.label,
        })
        .hasAttribute('disabled'),
    ).toBe(true)
  })

  /** the states it inherits reach assistive technology, not only the eye. */
  it('exposes the disabled and loading states it inherits @state-exposed', () => {
    const { unmount } = renderWithProviders(
      <ApplicationLocaleSwitcher disabled />,
    )

    expect(
      screen
        .getByRole('combobox', {
          name: messages.app.locale.label,
        })
        .hasAttribute('disabled'),
    ).toBe(true)
    unmount()

    renderWithProviders(<ApplicationLocaleSwitcher loading />)

    expect(
      screen
        .getByRole('combobox', {
          name: messages.app.locale.label,
        })
        .getAttribute('aria-busy'),
    ).toBe('true')
  })

  /** loading says so and blocks the choice — both, never one alone. */
  it('blocks the choice while loading, and says it is busy @compound-state', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()

    renderWithProviders(
      <ApplicationLocaleSwitcher
        loading
        onChange={onChange}
      />,
    )

    const combobox = screen.getByRole('combobox', {
      name: messages.app.locale.label,
    })

    await user.click(combobox)

    expect(combobox.getAttribute('aria-busy')).toBe('true')
    expect(combobox.hasAttribute('disabled')).toBe(true)
    expect(screen.queryByRole('option')).toBeNull()
    expect(onChange).not.toHaveBeenCalled()
  })
})
