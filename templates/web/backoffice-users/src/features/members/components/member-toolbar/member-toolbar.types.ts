import type { MemberListToolbarProps } from '@/features/members/components/member-list-toolbar/member-list-toolbar.types'

export type MemberToolbarProps = Pick<MemberListToolbarProps, 'onSearchChange' | 'search'>
