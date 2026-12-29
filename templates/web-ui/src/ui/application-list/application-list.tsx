import { Flex, Page } from '@turystack/react-ui'

import type { ApplicationListProps } from '@/ui/application-list/application-list.types.js'

/**
 * The body of every list screen (ux-pattern 03-list, owner decision
 * 2026-11-29): the tools, then the list, one page rhythm apart — the same
 * space whether the list sits right under the page's title or inside one of
 * its tabs, so no screen spaces it by hand.
 */
export function ApplicationList({ children, toolbar }: ApplicationListProps) {
  return (
    <Flex
      align="stretch"
      direction="column"
      gap="lg"
    >
      <Page.Toolbar>{toolbar}</Page.Toolbar>
      <Page.Content>{children}</Page.Content>
    </Flex>
  )
}
