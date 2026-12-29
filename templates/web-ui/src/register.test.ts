import { describe, expectTypeOf, it } from 'vitest'

import type {
  BaseProfile,
  RegisteredTypeMismatch,
  UserProfile,
  UserSession,
} from '@/register.js'

describe('Register', () => {
  it('reads the least it needs of a profile and a session no app registered', () => {
    expectTypeOf<UserProfile>().toEqualTypeOf<BaseProfile>()
    expectTypeOf<UserSession>().toHaveProperty('session_id')
  })

  it('names the key whose registered type lacks a field the package reads', () => {
    expectTypeOf<RegisteredTypeMismatch<'profile'>>().toEqualTypeOf<{
      'the type registered for this key lacks a field __SCOPE__/web-ui reads': 'profile'
    }>()
  })
})
