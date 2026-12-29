// turystack:file-if sign_in_redirect
import { createFileRoute } from '@tanstack/react-router'

import { SocialSignInCallback } from '@/features/social-sign-in/components/social-sign-in-callback/social-sign-in-callback'
import type { PendingSignIn } from '@/support/social-credential/social-credential'

export const Route = createFileRoute('/_auth/social-callback')({
  component: SocialCallbackRoute,
})

function SocialCallbackRoute() {
  const navigate = Route.useNavigate()

  function handleReturn(signIn: PendingSignIn | undefined) {
    const search = {
      client_id: signIn?.clientId ?? '',
      login_hint: '',
      transaction_id: signIn?.transactionId ?? '',
    }

    if (signIn?.invitationToken === undefined) {
      void navigate({
        search,
        to: '/',
      })
    } else {
      void navigate({
        search: {
          ...search,
          token: signIn.invitationToken,
        },
        to: '/invitation',
      })
    }
  }

  return (
    <SocialSignInCallback
      onReturn={handleReturn}
      onSignedIn={handleSignedIn}
    />
  )
}

function handleSignedIn(url: string) {
  window.location.assign(url)
}
