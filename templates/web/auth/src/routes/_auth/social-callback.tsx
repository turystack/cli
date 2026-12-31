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

// turystack:if company && sign_up_form
  function handleSignUp(signIn: PendingSignIn | undefined) {
    void navigate({
      search: {
        client_id: signIn?.clientId ?? '',
        login_hint: '',
        transaction_id: signIn?.transactionId ?? '',
      },
      to: '/sign-up',
    })
  }

// turystack:end
  return (
    <SocialSignInCallback
      onReturn={handleReturn}
      onSignedIn={handleSignedIn}
// turystack:if company && sign_up_form
      onSignUp={handleSignUp}
// turystack:end
    />
  )
}

function handleSignedIn(url: string) {
  window.location.assign(url)
}
