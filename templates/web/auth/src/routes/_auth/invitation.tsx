import { createFileRoute } from '@tanstack/react-router'

import { InvitationAcceptance } from '@/features/invitation/components/invitation-acceptance/invitation-acceptance'
import {
  continueInvitation,
// turystack:if company
  type InvitationKind,
// turystack:end
  readInvitationSearch,
} from '@/support/invitation-hint/invitation-hint'
import { isSignInPending } from '@/support/sign-in-url/sign-in-url'

export const Route = createFileRoute('/_auth/invitation')({
  component: InvitationRoute,
  validateSearch: readInvitationSearch,
})

function InvitationRoute() {
  const search = Route.useSearch()
// turystack:if invite_link
  const navigate = Route.useNavigate()
// turystack:end

// turystack:if company
  function handleContinue(kind: InvitationKind) {
    continueInvitation(search.token, kind)
  }
// turystack:else
  function handleContinue() {
    continueInvitation(search.token)
  }
// turystack:end

// turystack:if invite_link
  function handleProved(token: string) {
    void navigate({
      replace: true,
      search: {
        ...search,
        token,
      },
    })
  }

// turystack:end
  return (
    <InvitationAcceptance
      clientId={search.client_id}
// turystack:if account_form || sign_in_apple
      onAccepted={handleAccepted}
// turystack:end
      onContinue={handleContinue}
// turystack:if invite_link
      onProved={handleProved}
// turystack:end
      token={search.token}
      transactionId={isSignInPending(search) ? search.transaction_id : ''}
    />
  )
}
// turystack:if account_form || sign_in_apple

function handleAccepted(url: string) {
  window.location.assign(url)
}
// turystack:end
