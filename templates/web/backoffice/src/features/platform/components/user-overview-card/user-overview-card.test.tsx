import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'

import { makeUser } from '@/support/test/fixtures/platform'

import { UserOverviewCard } from './user-overview-card'
import { applicationBaseLocale, applicationLocaleNames } from '__SCOPE__/web-ui'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { getUser } from '@/~sdk/user/get-user'
import messages from '@/i18n/__BASE_LOCALE__/index'

const read = vi.fn()

answerWith(getUser, read)

const copy = messages.iam.people

function mount() {
  return renderWithProviders(
    <UserOverviewCard userId="usr_00UTbTGAj02vptbQdLyYx7M8" />,
  )
}

function retry() {
  return screen.queryByRole('button', {
    name: messages.app.actions.tryAgain,
  })
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('the outcomes of the person read @five-outcomes', () => {
  it('pending: no retry while the read is on its way', () => {
    read.mockReturnValue(new Promise(() => undefined))

    mount()

    expect(retry()).toBeNull()
  })

  it('error: a person who left, in its words, with a retry', async () => {
    read.mockRejectedValue(apiFailure(404, 'iam.user_not_found', 'Not found'))

    mount()

    expect(
      await screen.findByText(messages.iam.errors.user_not_found),
    ).toBeDefined()
    expect(retry()).not.toBeNull()
  })

  it('denied: the reason, with no retry @denial-visible', async () => {
    read.mockRejectedValue(apiFailure(403, 'access.forbidden', 'Forbidden'))

    mount()

    expect(
      await screen.findAllByText(messages.access.errors.forbidden),
    ).not.toHaveLength(0)
    expect(retry()).toBeNull()
  })

  it('success: their contact, whether it is verified, and a sign-in never made said plainly', async () => {
    read.mockResolvedValue(
      makeUser({
        last_signed_in_at: null,
      }),
    )

    mount()

    expect(await screen.findByText(copy.verifiedTitle)).toBeDefined()
    // turystack:if email_required
    expect(screen.getByText('ana@acme.test')).toBeDefined()
    // turystack:else
    expect(screen.getByText('+5511998877665')).toBeDefined()
    // turystack:end
    // turystack:if phone_required && !phone_proof
    expect(screen.getAllByText(copy.unverified)).toHaveLength(1)
    // turystack:else
    expect(screen.queryByText(copy.unverified)).toBeNull()
    // turystack:end
    expect(screen.getByText(new RegExp(copy.never, 'u'))).toBeDefined()
  })

  // turystack:if email && phone
  it('success: an e-mail still to verify, and the phone with its own state', async () => {
    read.mockResolvedValue(
      makeUser({
        email_verified: false,
        phone: '+5511998877665',
        phone_verified: false,
      }),
    )

    mount()

    expect(await screen.findByText('+5511998877665')).toBeDefined()
    expect(screen.getByText(copy.unverifiedTitle)).toBeDefined()
    expect(screen.getAllByText(copy.unverified)).toHaveLength(2)
  })

  // turystack:end
  it('success: the language in its own words, a code no app ships as is', async () => {
    read.mockResolvedValue(
      makeUser({
        locale: applicationBaseLocale,
      }),
    )

    const view = mount()

    expect(
      await screen.findByText(applicationLocaleNames[applicationBaseLocale]),
    ).toBeDefined()

    read.mockResolvedValue(
      makeUser({
        locale: 'xx',
      }),
    )
    view.unmount()
    mount()

    expect(await screen.findByText('xx')).toBeDefined()
  })

  it('has no accessibility violations @axe-clean', async () => {
    read.mockResolvedValue(makeUser())

    const { container } = mount()

    // turystack:if email_required
    await screen.findByText('ana@acme.test')
    // turystack:else
    await screen.findByText('+5511998877665')
    // turystack:end

    expect(await axe(container)).toHaveNoViolations()
  })
})
