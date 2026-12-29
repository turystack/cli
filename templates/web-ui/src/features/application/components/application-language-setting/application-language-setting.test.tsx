import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'

import { ApplicationLanguageSetting } from '@/features/application/components/application-language-setting/application-language-setting.js'
import {
  applicationBaseLocale,
  applicationLocaleNames,
  applicationLocales,
} from '@/support/application-locales/application-locales.constants.js'
import { messages } from '@/support/test/messages.js'

const other =
  applicationLocales.find((locale) => locale !== applicationBaseLocale) ??
  applicationBaseLocale

function field() {
  return screen.getByRole('combobox', {
    name: messages.app.locale.label,
  })
}

describe('ApplicationLanguageSetting', () => {
  it('hands the language picked to the app', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()

    renderWithProviders(<ApplicationLanguageSetting onChange={onChange} />)

    await user.click(field())
    await user.click(
      await screen.findByRole('option', {
        name: applicationLocaleNames[other],
      }),
    )

    expect(onChange).toHaveBeenCalledWith(other)
  })

  it('says under the field why the API refused the last save', async () => {
    const { container } = renderWithProviders(
      <ApplicationLanguageSetting
        onChange={vi.fn()}
        refused={apiFailure(400, 'validation.invalid_payload', 'Invalid payload')}
      />,
    )

    expect(
      screen.getByText(messages.validation.errors.invalid_payload),
    ).toBeDefined()
    expect(await axe(container)).toHaveNoViolations()
  })
})
