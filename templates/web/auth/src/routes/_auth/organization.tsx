// turystack:file-if company
import { createFileRoute } from '@tanstack/react-router'

import { OrganizationChoiceList } from '@/features/organization-choice/components/organization-choice-list/organization-choice-list'
import { readSignInSearch } from '@/support/sign-in-search/sign-in-search'
import { signInUrlOf } from '@/support/sign-in-url/sign-in-url'

export const Route = createFileRoute('/_auth/organization')({
  component: OrganizationChoiceRoute,
  validateSearch: readSignInSearch,
})

function OrganizationChoiceRoute() {
  const search = Route.useSearch()

  function handleSignIn() {
    window.location.assign(signInUrlOf(search.client_id))
  }

  return (
    <OrganizationChoiceList
      clientId={search.client_id}
      onChosen={handleChosen}
      onSignIn={handleSignIn}
      transactionId={search.transaction_id}
    />
  )
}

function handleChosen(url: string) {
  window.location.assign(url)
}
