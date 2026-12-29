import { Layout, Page } from '@turystack/react-ui'

import type { ApplicationPageProps } from '@/ui/application-page/application-page.types.js'

/**
 * The container of every page of a product app (roadmap 33 item 10, owner
 * decision 2026-12-02): the same narrower column, padding and rhythm for a
 * home, a list and a record's detail, so moving from a list into one of its
 * records never moves the page's left edge or its width. A route renders its
 * page through this and nothing else; an overlay the route opens (a sheet, a
 * dialog) goes inside too, as it renders in a portal.
 */
export function ApplicationPage({ children }: ApplicationPageProps) {
  return (
    <Layout.Content maxWidth="lg">
      <Page>{children}</Page>
    </Layout.Content>
  )
}
