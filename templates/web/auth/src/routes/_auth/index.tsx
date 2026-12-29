import { createFileRoute, redirect } from '@tanstack/react-router'

import { invitationOfSearch } from '@/support/invitation-hint/invitation-hint'
// turystack:if sign_in_password
import { UserSignInForm } from '@/features/sign-in/components/user-sign-in-form/user-sign-in-form'
// turystack:end
// turystack:if !sign_in_password && sign_in_code
import { UserCodeSignInForm } from '@/features/code-sign-in/components/user-code-sign-in-form/user-code-sign-in-form'
// turystack:end
// turystack:if !sign_in_password && !sign_in_code
import { UserProviderSignIn } from '@/features/social-sign-in/components/user-provider-sign-in/user-provider-sign-in'
// turystack:end
import { readSignInSearch } from '@/support/sign-in-search/sign-in-search'

export const Route = createFileRoute('/_auth/')({
  beforeLoad: ({ search }) => {
    const invitation = invitationOfSearch(search)

    if (invitation) {
      throw redirect({
        replace: true,
        search: {
          ...invitation,
          login_hint: '',
        },
        to: '/invitation',
      })
    }
  },
  component: SignInRoute,
  validateSearch: readSignInSearch,
})

function SignInRoute() {
  const search = Route.useSearch()
// turystack:if sign_in_password || sign_up_form
  const navigate = Route.useNavigate()
// turystack:end

// turystack:if sign_up_form
  function handleSignUp() {
    void navigate({
      search,
      to: '/sign-up',
    })
  }

// turystack:end
// turystack:if sign_in_password && sign_in_code
  function handleUseCode() {
    void navigate({
      search,
      to: '/code',
    })
  }

// turystack:end
// turystack:if sign_in_password
  function handleForgotPassword() {
    void navigate({
      search,
      to: '/forgot-password',
    })
  }

// turystack:end
  return (
{/* turystack:if sign_in_password */}
    <UserSignInForm
      clientId={search.client_id}
      onForgotPassword={handleForgotPassword}
      onSignedIn={handleSignedIn}
// turystack:if sign_up_form
      onSignUp={handleSignUp}
// turystack:end
// turystack:if sign_in_code
      onUseCode={handleUseCode}
// turystack:end
      transactionId={search.transaction_id}
    />
{/* turystack:end */}
{/* turystack:if !sign_in_password && sign_in_code */}
    <UserCodeSignInForm
      clientId={search.client_id}
      onSignedIn={handleSignedIn}
// turystack:if sign_up_form
      onSignUp={handleSignUp}
// turystack:end
      transactionId={search.transaction_id}
    />
{/* turystack:end */}
{/* turystack:if !sign_in_password && !sign_in_code */}
    <UserProviderSignIn
      clientId={search.client_id}
// turystack:if sign_in_apple
      onSignedIn={handleSignedIn}
// turystack:end
      transactionId={search.transaction_id}
    />
{/* turystack:end */}
  )
}
// turystack:if sign_in_password || sign_in_code || sign_in_apple

function handleSignedIn(url: string) {
  window.location.assign(url)
}
// turystack:end
