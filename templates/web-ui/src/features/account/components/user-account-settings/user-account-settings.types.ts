import type { ModalProps } from '@turystack/react-ui'
import type { ReactNode } from 'react'

/** A section of the person's own settings. */
export type UserAccountSectionId =
  | 'profile'
  | 'preferences'
// turystack:if notice_preference
  | 'notifications'
// turystack:end
// turystack:if sign_in_password
  | 'security'
// turystack:end
  | 'sessions'

// turystack:if company
/**
 * A section the app adds to manage what the session acts for, such as its
 * organization. Its key is the app's own — the app may name them as a union —
 * and never one of the person's own sections.
 */
export type UserAccountManagementSection<TSectionId extends string = string> = {
  /** What the section shows: the app's own management piece. */
  content: ReactNode
  /** What the section holds, under its name in the header. */
  description: ReactNode
  /** A `@turystack/react-icons` icon, at 16. */
  icon: ReactNode
  /** Its key, in the app's own words. */
  id: TSectionId
  label: string
}

/** The app's management sections, in a group of the rail of their own. */
export type UserAccountManagement = {
  /** Names the group in the rail. */
  label: string
  sections: UserAccountManagementSection[]
}

// turystack:end
// turystack:if company
/** Any section the settings may open: one of the person's own, or one the app manages. */
export type UserAccountSettingsSectionId =
  | UserAccountSectionId
  | UserAccountManagementSection['id']
// turystack:else
/** Any section the settings may open. */
export type UserAccountSettingsSectionId = UserAccountSectionId
// turystack:end

export type UserAccountSettingsProps = Required<Pick<ModalProps, 'open'>> & {
  // turystack:if company
  /** The app's management sections, after the person's own; none by default. */
  management?: UserAccountManagement
  // turystack:end
  /** The person closed it: the modal, the close button, Escape. */
  onOpenChange: (open: boolean) => void
  /** The person picked another section in the rail. */
  onSectionChange: (section: UserAccountSettingsSectionId) => void
  /** The section on screen; one the app holds no content for falls back to the first. */
  section: UserAccountSettingsSectionId
  /** What each of the person's sections shows: only the sections given are in the rail. */
  sections: Partial<Record<UserAccountSectionId, ReactNode>>
}

export type UserAccountSettingsRailButtonProps = {
  icon: ReactNode
  label: string
  /** Whether it is the section on screen. */
  selected: boolean
  onSelect: (section: UserAccountSettingsSectionId) => void
  section: UserAccountSettingsSectionId
}
