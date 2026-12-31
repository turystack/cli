// turystack:file-if sign_in_password && sign_in_code
import { createFileRoute } from '@tanstack/react-router'

import { UserCodeSignInForm } from '@/features/code-sign-in/components/user-code-sign-in-form/user-code-sign-in-form'
import { readSignInSearch } from '@/support/sign-in-search/sign-in-search'

export const Route = createFileRoute('/_auth/code')({
  component: CodeSignInRoute,
  validateSearch: readSignInSearch,
})

function CodeSignInRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  function handleUsePassword() {
    void navigate({
      search,
      to: '/',
    })
  }

// turystack:if company && sign_up_form
  function handleSignUp() {
    void navigate({
      search,
      to: '/sign-up',
    })
  }

// turystack:end
  return (
    <UserCodeSignInForm
      clientId={search.client_id}
      onSignedIn={handleSignedIn}
// turystack:if company && sign_up_form
      onSignUp={handleSignUp}
// turystack:end
      onUsePassword={handleUsePassword}
      transactionId={search.transaction_id}
    />
  )
}

function handleSignedIn(url: string) {
  window.location.assign(url)
}
