// turystack:file-if sign_up_form
import { createFileRoute, redirect } from '@tanstack/react-router'

import { opensSignUp } from '__SCOPE__/oauth-clients'
import { UserSignUpForm } from '@/features/sign-up/components/user-sign-up-form/user-sign-up-form'
import { readSignInSearch } from '@/support/sign-in-search/sign-in-search'

export const Route = createFileRoute('/_auth/sign-up')({
  beforeLoad: ({ search }) => {
    const signUpOpen = opensSignUp(search.client_id)

    if (!signUpOpen) {
      throw redirect({
        replace: true,
        search,
        to: '/',
      })
    }
  },
  component: SignUpRoute,
  validateSearch: readSignInSearch,
})

function SignUpRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  function handleSignIn() {
    void navigate({
      search,
      to: '/',
    })
  }

  return (
    <UserSignUpForm
      clientId={search.client_id}
      onSignedIn={handleSignedIn}
      onSignIn={handleSignIn}
      transactionId={search.transaction_id}
    />
  )
}

function handleSignedIn(url: string) {
  window.location.assign(url)
}
