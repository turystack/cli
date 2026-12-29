import { createFileRoute } from '@tanstack/react-router'

import { Page } from '@turystack/react-ui'

import { UserOverviewCard } from '@/features/users/components/user-overview-card/user-overview-card'
import { UserPageHeader } from '@/features/users/components/user-page-header/user-page-header'
import { ApplicationPage } from '__SCOPE__/web-ui'

export const Route = createFileRoute('/_app/users/$userId')({
  component: UserRoute,
})

function UserRoute() {
  const { userId } = Route.useParams()

  return (
    <ApplicationPage>
      <UserPageHeader userId={userId} />
      <Page.Content>
        <UserOverviewCard userId={userId} />
      </Page.Content>
    </ApplicationPage>
  )
}
