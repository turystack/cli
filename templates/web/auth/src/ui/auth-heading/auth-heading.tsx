import { Flex, Typography } from '@turystack/react-ui'

import type { AuthHeadingProps } from '@/ui/auth-heading/auth-heading.types'

/**
 * The title of an auth screen and its one line under it, centred over the
 * narrow column the form sits in — the page's one heading.
 */
export function AuthHeading({ description, title }: AuthHeadingProps) {
  return (
    <Flex
      align="stretch"
      direction="column"
      gap="none"
    >
      <Typography
        align="center"
        component="h1"
        size="xl"
        weight="semibold"
      >
        {title}
      </Typography>
      {description ? (
        <Typography
          align="center"
          component="p"
          size="sm"
          variant="muted"
        >
          {description}
        </Typography>
      ) : null}
    </Flex>
  )
}
