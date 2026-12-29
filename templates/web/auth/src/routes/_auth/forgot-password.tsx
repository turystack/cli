// turystack:file-if sign_in_password
import { createFileRoute } from '@tanstack/react-router'

import { UserPasswordResetForm } from '@/features/password-reset/components/user-password-reset-form/user-password-reset-form'
import { readSignInSearch } from '@/support/sign-in-search/sign-in-search'

export const Route = createFileRoute('/_auth/forgot-password')({
  component: PasswordResetRoute,
  validateSearch: readSignInSearch,
})

function PasswordResetRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  function handleSignIn() {
    void navigate({
      search,
      to: '/',
    })
  }

  return (
    <UserPasswordResetForm
      clientId={search.client_id}
      onReset={handleReset}
      onSignIn={handleSignIn}
      transactionId={search.transaction_id}
    />
  )
}

function handleReset(url: string) {
  window.location.assign(url)
}
