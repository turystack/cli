// turystack:file-if sign_in_social
import { describe, expect, it } from 'vitest'

import {
  mockUserSocialIdentity,
  UserSocialIdentity,
} from '@/entities/user-social-identity/index.js'

describe('UserSocialIdentity', () => {
  it('keeps the columns of its row', () => {
    expect(mockUserSocialIdentity()).toMatchObject({
      provider: '__SOCIAL_PROVIDER__',
      provider_email: 'ana@acme.test',
      provider_user_id: '104729183746501928374',
    })
  })

  it('links a person to the subject and the address the provider asserted', () => {
    expect(
      UserSocialIdentity.linkOf('usr_00UTbTGAj02vptbQdLyYx7M8', {
        email: 'ana@acme.test',
        id: '104729183746501928374',
        provider: '__SOCIAL_PROVIDER__',
      }),
    ).toEqual({
      provider: '__SOCIAL_PROVIDER__',
      provider_email: 'ana@acme.test',
      provider_user_id: '104729183746501928374',
      user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
    })
  })

  it('links a subject whose provider sent no address', () => {
    expect(
      UserSocialIdentity.linkOf('usr_00UTbTGAj02vptbQdLyYx7M8', {
        email: null,
        id: '104729183746501928374',
        provider: '__SOCIAL_PROVIDER__',
      }).provider_email,
    ).toBeNull()
  })
})
