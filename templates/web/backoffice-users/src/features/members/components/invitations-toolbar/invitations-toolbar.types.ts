import type { MemberListToolbarProps } from '@/features/members/components/member-list-toolbar/member-list-toolbar.types'

export type InvitationsToolbarProps = Pick<MemberListToolbarProps, 'onSearchChange' | 'search'>
