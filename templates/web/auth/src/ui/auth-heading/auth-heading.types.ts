import type { ReactNode } from 'react'

export type AuthHeadingProps = {
  /** The one line under the title: what the screen asks, or what just happened. */
  description?: ReactNode
  title: string
}
