// turystack:file-if sign_in_social && !sign_in_password && !sign_in_code
import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { renderWithProviders } from '@turystack/react-testing'

import { brand } from '__SCOPE__/brand'

import { UserProviderSignIn } from './user-provider-sign-in'
import messages from '@/i18n/__BASE_LOCALE__/index'

vi.mock('__SCOPE__/web-ui/client', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('__SCOPE__/web-ui/client')>()

  return {
    ...original,
    siteConfig: () => ({
      ...original.siteConfig(),
      socialProviders: [
        {
          clientId: 'client-1',
          provider: '__SOCIAL_PROVIDER__',
        },
      ],
    }),
  }
})

function mount(transactionId: string) {
  return renderWithProviders(
    <UserProviderSignIn
      clientId="__PRODUCT_APP__"
// turystack:if sign_in_apple
      onSignedIn={vi.fn()}
// turystack:end
      transactionId={transactionId}
    />,
  )
}

describe('UserProviderSignIn', () => {
  it('asks for the application when there is no transaction', () => {
    mount('')

    expect(
      screen.getByText(messages.iam.signIn.missingTransaction),
    ).toBeDefined()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('names the product and offers each provider, and nothing to type @axe-clean', async () => {
    const { container } = mount('tx_1')

    expect(
      screen.getByRole('heading', {
        name: messages.iam.signIn.title.replace('{brand}', brand.name),
      }),
    ).toBeDefined()
    expect(
      screen.getByRole('button', {
        name: messages.iam.social.__SOCIAL_PROVIDER__,
      }),
    ).toBeDefined()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(await axe(container)).toHaveNoViolations()
  })
})
