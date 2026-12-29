import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'

import { AuthLayout } from '@/layouts/auth-layout/auth-layout'
import { readSignInSearch } from '@/support/sign-in-search/sign-in-search'
import { isSignInPending, signInUrlOf } from '@/support/sign-in-url/sign-in-url'

export const Route = createFileRoute('/_auth')({
  beforeLoad: ({ location, search }) => {
    const isInvitation = location.pathname === '/invitation'
// turystack:if sign_in_redirect
    const isProviderAnswer = location.pathname === '/social-callback'

    if (!isSignInPending(search) && !isInvitation && !isProviderAnswer) {
// turystack:else

    if (!isSignInPending(search) && !isInvitation) {
// turystack:end
      throw redirect({
        href: signInUrlOf(search.client_id),
      })
    }
  },
  component: AuthRoute,
  validateSearch: readSignInSearch,
})

function AuthRoute() {
  const search = Route.useSearch()

  return (
    <AuthLayout clientId={search.client_id}>
      <Outlet />
    </AuthLayout>
  )
}
