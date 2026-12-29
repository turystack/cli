// turystack:file-if sign_in_social
import { useCallback } from 'react'

import { useAcceptInvitation } from '@/~sdk/invitation/accept-invitation'
import { useSignInWithProvider } from '@/~sdk/session/sign-in-with-provider'
import type { SocialAnswer } from '@/features/social-sign-in/hooks/use-social-answer/use-social-answer.types'
import { useCompleteSignIn } from '@/hooks/use-complete-sign-in/use-complete-sign-in'
import { browserTimeZone } from '@/support/browser-time-zone/browser-time-zone'

// Sends the provider's credential: with an invitation's token it accepts the invitation, otherwise it signs in.
export function useSocialAnswer(onSignedIn: (url: string) => void) {
  const { mutateAsync: signInWithProvider } = useSignInWithProvider()
  const { mutateAsync: acceptInvitation } = useAcceptInvitation()
  const completeSignIn = useCompleteSignIn()

  return useCallback(
    function answer({
      clientId,
      invitationToken,
      transactionId,
      ...credential
    }: SocialAnswer): Promise<void> {
// turystack:if open_sign_up
      const body = {
        ...credential,
        time_zone: browserTimeZone(),
        transaction_id: transactionId,
      }

// turystack:end
      return completeSignIn(
        clientId,
        () =>
          invitationToken === undefined
// turystack:if open_sign_up
            ? signInWithProvider({
                body,
              })
            : acceptInvitation({
                body: {
                  ...body,
                  token: invitationToken,
                },
              }),
// turystack:else
            ? signInWithProvider({
                body: {
                  id_token: credential.id_token,
                  provider: credential.provider,
                  transaction_id: transactionId,
                },
              })
            : acceptInvitation({
                body: {
                  ...credential,
                  time_zone: browserTimeZone(),
                  token: invitationToken,
                  transaction_id: transactionId,
                },
              }),
// turystack:end
        onSignedIn,
      )
    },
    [
      acceptInvitation,
      completeSignIn,
      onSignedIn,
      signInWithProvider,
    ],
  )
}
