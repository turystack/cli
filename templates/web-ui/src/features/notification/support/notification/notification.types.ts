// turystack:file-if notice_in_app
import type { ListSearch } from '@/support/list-search/list-search.js'

/** What the screen of the notices takes from its route: the address, and how it changes. */
export type NotificationSearchControl = {
  onSearchChange: (search: ListSearch) => void
  search: ListSearch
}
