// turystack:file-if sign_in_social
import { iamExceptions, userSocialIdentitySchema } from '__SCOPE__/iam'

import { defineRoute } from '@turystack/nestjs-server/contract'

import { profileResponse, verifiedProfile } from '@/controllers/backoffice/iam/profile/profile.controller.contract.js'

export const userSocialIdentityPathParameters = userSocialIdentitySchema.pick({
  user_social_identity_id: true,
})

// turystack:if sign_in_password || sign_in_code
const PROFILE = verifiedProfile('backoffice')

// turystack:end
export const userSocialIdentityBackofficeRoutes = [
  defineRoute({
    audience: 'backoffice',
    can: 'none',
    description: 'Unlinks a provider from the own account.',
    exceptions: [
      iamExceptions.lastSignInMethod,
      iamExceptions.socialIdentityNotFound,
    ],
    impact: 'none',
    method: 'DELETE',
    mocks: {
// turystack:if sign_in_password || sign_in_code
      default: {
        ...PROFILE,
        user: {
          ...PROFILE.user,
          social_identities: [],
        },
      },
// turystack:else
      default: verifiedProfile('backoffice'),
// turystack:end
      denied: iamExceptions.lastSignInMethod,
      error: iamExceptions.socialIdentityNotFound,
    },
    operationId: 'deleteUserSocialIdentity',
    path: 'user-social-identities/{user_social_identity_id}',
    pathParameters: userSocialIdentityPathParameters,
    response: profileResponse,
    status: 200,
    summary: 'Unlink Social Identity',
    tag: 'UserSocialIdentity',
  }),
]
