// turystack:file-if content_inputs
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '@turystack/react-testing'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { RoleTextsFields } from '@/features/role/components/role-texts-fields/role-texts-fields.js'
import {
  everyLanguage,
  roleTextsDraftOf,
} from '@/features/role/support/role-texts/role-texts.js'
import type { RoleTextsDraft } from '@/features/role/support/role-texts/role-texts.types.js'
import {
  applicationBaseLocale,
  applicationLocaleNames,
  applicationLocales,
} from '@/support/application-locales/application-locales.constants.js'
import { messages } from '@/support/test/messages.js'

const copy = messages.iam.roles

const onChange = vi.fn()

function Harness({
  initial = roleTextsDraftOf(),
  showIssues,
}: {
  initial?: RoleTextsDraft
  showIssues?: boolean
}) {
  const [language, setLanguage] = useState(applicationBaseLocale)
  const [texts, setTexts] = useState(initial)

  function handleChange(next: RoleTextsDraft) {
    setTexts(next)
    onChange(next)
  }

  return (
    <RoleTextsFields
      language={language}
      onChange={handleChange}
      onLanguageChange={setLanguage}
      showIssues={showIssues}
      texts={texts}
    />
  )
}

function nameField() {
  return screen.getByRole('textbox', {
    name: copy.name,
  })
}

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

describe('RoleTextsFields', () => {
  it('writes the name in each language, one tab at a time', async () => {
    const user = userEvent.setup()

    renderWithProviders(<Harness />)

    for (const locale of applicationLocales) {
      await user.click(
        screen.getByRole('tab', {
          name: applicationLocaleNames[locale],
        }),
      )
      await user.type(nameField(), `Support ${locale}`)
    }

    expect(onChange).toHaveBeenLastCalledWith({
      description: everyLanguage(''),
      name: Object.fromEntries(
        applicationLocales.map((locale) => [
          locale,
          `Support ${locale}`,
        ]),
      ),
    })
  })

  it('says what is missing only once it is asked to', () => {
    const quiet = renderWithProviders(<Harness />)

    expect(screen.queryByText(copy.nameRequired)).toBeNull()
    quiet.unmount()

    renderWithProviders(<Harness showIssues />)

    expect(screen.getByText(copy.nameRequired)).toBeDefined()
  })

  it('asks for a description in every language once one has it', async () => {
    const user = userEvent.setup()
    const other = applicationLocales.find(
      (locale) => locale !== applicationBaseLocale,
    )

    renderWithProviders(
      <Harness
        initial={{
          description: everyLanguage(''),
          name: everyLanguage('Support'),
        }}
        showIssues
      />,
    )

    await user.type(
      screen.getByRole('textbox', {
        name: copy.descriptionLabel,
      }),
      'Answers customers.',
    )
    await user.click(
      screen.getByRole('tab', {
        name: applicationLocaleNames[other ?? applicationBaseLocale],
      }),
    )

    expect(screen.getByText(copy.descriptionInEveryLanguage)).toBeDefined()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = renderWithProviders(<Harness showIssues />)

    expect(await axe(container)).toHaveNoViolations()
  })
})
