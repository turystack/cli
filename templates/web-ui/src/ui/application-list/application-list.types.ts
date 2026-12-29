import type { ReactNode } from 'react'

export type ApplicationListProps = {
  children: ReactNode // the list itself: the table and its pager
  toolbar: ReactNode // the list's ApplicationListToolbar
}
