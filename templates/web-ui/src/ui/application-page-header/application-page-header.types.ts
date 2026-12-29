import type { PageHeaderBack } from '@turystack/react-ui'
import type { ReactNode } from 'react'

export type ApplicationPageHeaderProps = {
  action?: ReactNode // the page's own action, at the end of the title row
  back?: PageHeaderBack // the way back to the list, on a detail page
  badge?: ReactNode // a chip right after the title
  description?: ReactNode // what the page holds, under the title
  eyebrow?: ReactNode // the small line above the title, on a detail page
  icon: ReactNode // the page's mark: its rail item's icon (required)
  title: ReactNode // what the page is
}
