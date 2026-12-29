// turystack:file-if sign_in_social
import { expect, it, vi } from 'vitest'

import { offeredProviders } from './social-provider'

const configured = vi.hoisted(() => ({
  socialProviders: undefined as unknown,
}))

vi.mock('__SCOPE__/web-ui/client', () => ({
  siteConfig: () => configured,
}))

it('offers only a provider the stage turns on and the API verifies', () => {
  expect(offeredProviders()).toEqual([])

  configured.socialProviders = [
    {
      clientId: 'client-1',
      provider: '__SOCIAL_PROVIDER__',
    },
    {
      clientId: 'client-2',
      provider: 'another',
    },
  ]

  expect(offeredProviders()).toEqual([
    {
      clientId: 'client-1',
      provider: '__SOCIAL_PROVIDER__',
    },
  ])
})
