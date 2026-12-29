import type { GeneratedFiles } from '../../../workspace/fs.js'
import type { SupportedLocale } from '../../../workspace/locales.js'
import { pascalCase } from '../../../workspace/names.js'
import { devUrl } from '../../../workspace/portless.js'
import type { Features } from '../questions/features.js'
import { holds, resolveConditions } from './conditions.js'
import { iamRouteContractSources } from './iam/api-sources.js'
import {
  type IamContractDeclaration,
  renderIamContractDeclarations,
} from './iam/contract-model.js'
import { sessionMethodsOf } from './social-providers.js'
import { contactTokensOf } from './template-sources.js'
import { CALLBACK_PATH } from './web.js'

// turystack-proof:pattern-data — this file emits source text.

type PermissionCatalogueEntry = {
  audience: string
  description: string
  group: string
  key: string
  title: string
  /** The condition that writes it, as a template's mark has it; none, always. */
  when?: string
}

/**
 * The permission catalogue `create` seeds (\`src/support/iam.permissions.ts\`
 * of the iam domain), as the Design's mocks hand it out: written into the
 * console's profile contract as data, so a mock reads no seed of the domain,
 * and the template test holds the two equal.
 */
const IAM_PERMISSIONS: readonly PermissionCatalogueEntry[] = [
  {
    audience: 'console',
    description: 'Read your own profile.',
    group: 'profile',
    key: 'console:profile.read',
    title: 'View profile',
    when: 'company',
  },
  {
    audience: 'console',
    description: 'Change your own profile.',
    group: 'profile',
    key: 'console:profile.update',
    title: 'Edit profile',
    when: 'company',
  },
  {
    audience: 'console',
    description: 'Move your own account to another e-mail, proved by a code.',
    group: 'profile',
    key: 'console:profile.change_email',
    title: 'Change e-mail',
    when: 'company && email_proof',
  },
  {
    audience: 'console',
    description:
      'Move your own account to the new e-mail, with the code sent to it.',
    group: 'profile',
    key: 'console:profile.confirm_email_change',
    title: 'Confirm the new e-mail',
    when: 'company && email_proof',
  },
  {
    audience: 'console',
    description: 'Move your own account to another phone, proved by a code.',
    group: 'profile',
    key: 'console:profile.change_phone',
    title: 'Change phone',
    when: 'company && phone_proof',
  },
  {
    audience: 'console',
    description:
      'Move your own account to the new phone, with the code sent to it.',
    group: 'profile',
    key: 'console:profile.confirm_phone_change',
    title: 'Confirm the new phone',
    when: 'company && phone_proof',
  },
  {
    audience: 'console',
    description: 'Set a new password for your own account.',
    group: 'profile',
    key: 'console:profile.change_password',
    title: 'Change password',
    when: 'company && sign_in_password',
  },
  {
    audience: 'console',
    description: 'Delete your own account for good.',
    group: 'profile',
    key: 'console:profile.delete_account',
    title: 'Delete account',
    when: 'company',
  },
  {
    audience: 'console',
    description: 'Unlink a provider that signs your own account in.',
    group: 'profile',
    key: 'console:profile.unlink_social_identity',
    title: 'Unlink a provider sign-in',
    when: 'company && sign_in_social',
  },
  {
    audience: 'console',
    description: 'Prove your own e-mail with a code.',
    group: 'profile',
    key: 'console:profile.verify_email',
    title: 'Verify e-mail',
    when: 'company && email_verification',
  },
  {
    audience: 'console',
    description: 'Confirm your own e-mail with the code sent to it.',
    group: 'profile',
    key: 'console:profile.confirm_email',
    title: 'Confirm e-mail',
    when: 'company && email_verification',
  },
  {
    audience: 'console',
    description: 'Read where your own account is signed in.',
    group: 'profile',
    key: 'console:session.read',
    title: 'View sessions',
    when: 'company',
  },
  {
    audience: 'console',
    description: 'Act for another organization of yours.',
    group: 'profile',
    key: 'console:session.switch',
    title: 'Switch organization',
    when: 'company',
  },
  {
    audience: 'console',
    description:
      'Act in another workspace of this organization, or across all of it.',
    group: 'profile',
    key: 'console:session.switch_workspace',
    title: 'Switch workspace',
    when: 'workspaces',
  },
  {
    audience: 'console',
    description: 'Sign one of your own devices out.',
    group: 'profile',
    key: 'console:session.revoke',
    title: 'Sign a device out',
    when: 'company',
  },
  {
    audience: 'console',
    description: 'Sign every other device of yours out.',
    group: 'profile',
    key: 'console:session.revoke_others',
    title: 'Sign other devices out',
    when: 'company',
  },
  {
    audience: 'console',
    description: 'Read your own notifications.',
    group: 'profile',
    key: 'console:notification.read',
    title: 'View notifications',
    when: 'company && notice_in_app',
  },
  {
    audience: 'console',
    description: 'Mark one of your notifications read.',
    group: 'profile',
    key: 'console:notification.mark_read',
    title: 'Mark a notification read',
    when: 'company && notice_in_app',
  },
  {
    audience: 'console',
    description: 'Mark one of your notifications unread again.',
    group: 'profile',
    key: 'console:notification.mark_unread',
    title: 'Mark a notification unread',
    when: 'company && notice_in_app',
  },
  {
    audience: 'console',
    description: 'Mark all of your notifications read.',
    group: 'profile',
    key: 'console:notification.mark_all_read',
    title: 'Mark every notification read',
    when: 'company && notice_in_app',
  },
  {
    audience: 'console',
    description: 'Read which notices reach you, and where.',
    group: 'profile',
    key: 'console:notification_preference.read',
    title: 'View notification preferences',
    when: 'company && notice_preference',
  },
  {
    audience: 'console',
    description: 'Choose which notices reach you, and where.',
    group: 'profile',
    key: 'console:notification_preference.update',
    title: 'Change notification preferences',
    when: 'company && notice_preference',
  },
  {
    audience: 'console',
    description: 'List the organizations your own account belongs to.',
    group: 'organization',
    key: 'console:organization.list',
    title: 'List organizations',
    when: 'company',
  },
  {
    audience: 'console',
    description: 'Found another organization, owned by you.',
    group: 'organization',
    key: 'console:organization.create',
    title: 'Create organizations',
    when: 'company && open_sign_up',
  },
  {
    audience: 'console',
    description: 'Read the organization and its settings.',
    group: 'organization',
    key: 'console:organization.read',
    title: 'View organization',
    when: 'company',
  },
  {
    audience: 'console',
    description: 'Change the organization and its settings.',
    group: 'organization',
    key: 'console:organization.update',
    title: 'Edit organization',
    when: 'company',
  },
  {
    audience: 'console',
    description: 'Delete the organization, with its workspaces and members.',
    group: 'organization',
    key: 'console:organization.delete',
    title: 'Delete organization',
    when: 'workspaces',
  },
  {
    audience: 'console',
    description: 'Create a workspace inside the organization.',
    group: 'workspace',
    key: 'console:workspace.create',
    title: 'Create workspaces',
    when: 'workspaces',
  },
  {
    audience: 'console',
    description: 'Read the workspaces of the organization.',
    group: 'workspace',
    key: 'console:workspace.read',
    title: 'View workspaces',
    when: 'workspaces',
  },
  {
    audience: 'console',
    description: 'Rename a workspace of the organization.',
    group: 'workspace',
    key: 'console:workspace.update',
    title: 'Rename workspaces',
    when: 'workspaces',
  },
  {
    audience: 'console',
    description: 'Delete a workspace of the organization.',
    group: 'workspace',
    key: 'console:workspace.delete',
    title: 'Delete workspaces',
    when: 'workspaces',
  },
  {
    audience: 'console',
    description: 'Delete the organization, with its members.',
    group: 'organization',
    key: 'console:organization.delete',
    title: 'Delete organization',
    when: 'company && !workspaces',
  },
  {
    audience: 'console',
    description: 'Read the members of the organization.',
    group: 'member',
    key: 'console:member.read',
    title: 'View members',
    when: 'company',
  },
  {
    audience: 'console',
    description: 'Invite a person to the organization.',
    group: 'member',
    key: 'console:member.invite',
    title: 'Invite people',
    when: 'company',
  },
  {
    audience: 'console',
    description: 'Send an invitation again, with a new link.',
    group: 'member',
    key: 'console:invitation.resend',
    title: 'Resend invitations',
    when: 'company',
  },
  {
    audience: 'console',
    description: 'Withdraw a pending invitation.',
    group: 'member',
    key: 'console:invitation.revoke',
    title: 'Revoke invitations',
    when: 'company',
  },
  {
    audience: 'console',
    description: 'Withdraw a person from the organization.',
    group: 'member',
    key: 'console:member.remove',
    title: 'Remove members',
    when: 'company',
  },
  {
    audience: 'console',
    description: 'Change the role a member holds.',
    group: 'member',
    key: 'console:member.change_role',
    title: 'Change member roles',
    when: 'company',
  },
  {
    audience: 'console',
    description: 'Read the roles of the organization.',
    group: 'role',
    key: 'console:role.read',
    title: 'View roles',
    when: 'company',
  },
  {
    audience: 'console',
    description: 'Create a role of the organization.',
    group: 'role',
    key: 'console:role.create',
    title: 'Create roles',
    when: 'company',
  },
  {
    audience: 'console',
    description: 'Change the name and the permissions of a role.',
    group: 'role',
    key: 'console:role.update',
    title: 'Edit roles',
    when: 'company',
  },
  {
    audience: 'console',
    description: 'Delete a role of the organization.',
    group: 'role',
    key: 'console:role.delete',
    title: 'Delete roles',
    when: 'company',
  },
  {
    audience: 'console',
    description: 'Read what was done in the organization, and by whom.',
    group: 'audit',
    key: 'console:audit.read',
    title: 'View history',
    when: 'company && audit',
  },
  {
    audience: 'customer',
    description: 'Read your own profile.',
    group: 'profile',
    key: 'customer:profile.read',
    title: 'View profile',
    when: '!company',
  },
  {
    audience: 'customer',
    description: 'Change your own profile.',
    group: 'profile',
    key: 'customer:profile.update',
    title: 'Edit profile',
    when: '!company',
  },
  {
    audience: 'customer',
    description: 'Move your own account to another e-mail, proved by a code.',
    group: 'profile',
    key: 'customer:profile.change_email',
    title: 'Change e-mail',
    when: '!company && email_proof',
  },
  {
    audience: 'customer',
    description:
      'Move your own account to the new e-mail, with the code sent to it.',
    group: 'profile',
    key: 'customer:profile.confirm_email_change',
    title: 'Confirm the new e-mail',
    when: '!company && email_proof',
  },
  {
    audience: 'customer',
    description: 'Move your own account to another phone, proved by a code.',
    group: 'profile',
    key: 'customer:profile.change_phone',
    title: 'Change phone',
    when: '!company && phone_proof',
  },
  {
    audience: 'customer',
    description:
      'Move your own account to the new phone, with the code sent to it.',
    group: 'profile',
    key: 'customer:profile.confirm_phone_change',
    title: 'Confirm the new phone',
    when: '!company && phone_proof',
  },
  {
    audience: 'customer',
    description: 'Set a new password for your own account.',
    group: 'profile',
    key: 'customer:profile.change_password',
    title: 'Change password',
    when: '!company && sign_in_password',
  },
  {
    audience: 'customer',
    description: 'Delete your own account for good.',
    group: 'profile',
    key: 'customer:profile.delete_account',
    title: 'Delete account',
    when: '!company',
  },
  {
    audience: 'customer',
    description: 'Unlink a provider that signs your own account in.',
    group: 'profile',
    key: 'customer:profile.unlink_social_identity',
    title: 'Unlink a provider sign-in',
    when: '!company && sign_in_social',
  },
  {
    audience: 'customer',
    description: 'Prove your own e-mail with a code.',
    group: 'profile',
    key: 'customer:profile.verify_email',
    title: 'Verify e-mail',
    when: '!company && email_verification',
  },
  {
    audience: 'customer',
    description: 'Confirm your own e-mail with the code sent to it.',
    group: 'profile',
    key: 'customer:profile.confirm_email',
    title: 'Confirm e-mail',
    when: '!company && email_verification',
  },
  {
    audience: 'customer',
    description: 'Read where your own account is signed in.',
    group: 'profile',
    key: 'customer:session.read',
    title: 'View sessions',
    when: '!company',
  },
  {
    audience: 'customer',
    description: 'Sign one of your own devices out.',
    group: 'profile',
    key: 'customer:session.revoke',
    title: 'Sign a device out',
    when: '!company',
  },
  {
    audience: 'customer',
    description: 'Sign every other device of yours out.',
    group: 'profile',
    key: 'customer:session.revoke_others',
    title: 'Sign other devices out',
    when: '!company',
  },
  {
    audience: 'customer',
    description: 'Read your own notifications.',
    group: 'profile',
    key: 'customer:notification.read',
    title: 'View notifications',
    when: '!company && notice_in_app',
  },
  {
    audience: 'customer',
    description: 'Mark one of your notifications read.',
    group: 'profile',
    key: 'customer:notification.mark_read',
    title: 'Mark a notification read',
    when: '!company && notice_in_app',
  },
  {
    audience: 'customer',
    description: 'Mark one of your notifications unread again.',
    group: 'profile',
    key: 'customer:notification.mark_unread',
    title: 'Mark a notification unread',
    when: '!company && notice_in_app',
  },
  {
    audience: 'customer',
    description: 'Mark all of your notifications read.',
    group: 'profile',
    key: 'customer:notification.mark_all_read',
    title: 'Mark every notification read',
    when: '!company && notice_in_app',
  },
  {
    audience: 'customer',
    description: 'Read which notices reach you, and where.',
    group: 'profile',
    key: 'customer:notification_preference.read',
    title: 'View notification preferences',
    when: '!company && notice_preference',
  },
  {
    audience: 'customer',
    description: 'Choose which notices reach you, and where.',
    group: 'profile',
    key: 'customer:notification_preference.update',
    title: 'Change notification preferences',
    when: '!company && notice_preference',
  },
  {
    audience: 'backoffice',
    description: 'Read your own profile.',
    group: 'profile',
    key: 'backoffice:profile.read',
    title: 'View profile',
  },
  {
    audience: 'backoffice',
    description: 'Change your own profile.',
    group: 'profile',
    key: 'backoffice:profile.update',
    title: 'Edit profile',
  },
  {
    audience: 'backoffice',
    description: 'Move your own account to another e-mail, proved by a code.',
    group: 'profile',
    key: 'backoffice:profile.change_email',
    title: 'Change e-mail',
    when: 'email_proof',
  },
  {
    audience: 'backoffice',
    description:
      'Move your own account to the new e-mail, with the code sent to it.',
    group: 'profile',
    key: 'backoffice:profile.confirm_email_change',
    title: 'Confirm the new e-mail',
    when: 'email_proof',
  },
  {
    audience: 'backoffice',
    description: 'Move your own account to another phone, proved by a code.',
    group: 'profile',
    key: 'backoffice:profile.change_phone',
    title: 'Change phone',
    when: 'phone_proof',
  },
  {
    audience: 'backoffice',
    description:
      'Move your own account to the new phone, with the code sent to it.',
    group: 'profile',
    key: 'backoffice:profile.confirm_phone_change',
    title: 'Confirm the new phone',
    when: 'phone_proof',
  },
  {
    audience: 'backoffice',
    description: 'Set a new password for your own account.',
    group: 'profile',
    key: 'backoffice:profile.change_password',
    title: 'Change password',
    when: 'sign_in_password',
  },
  {
    audience: 'backoffice',
    description: 'Delete your own account for good.',
    group: 'profile',
    key: 'backoffice:profile.delete_account',
    title: 'Delete account',
  },
  {
    audience: 'backoffice',
    description: 'Unlink a provider that signs your own account in.',
    group: 'profile',
    key: 'backoffice:profile.unlink_social_identity',
    title: 'Unlink a provider sign-in',
    when: 'sign_in_social',
  },
  {
    audience: 'backoffice',
    description: 'Prove your own e-mail with a code.',
    group: 'profile',
    key: 'backoffice:profile.verify_email',
    title: 'Verify e-mail',
    when: 'email_verification',
  },
  {
    audience: 'backoffice',
    description: 'Confirm your own e-mail with the code sent to it.',
    group: 'profile',
    key: 'backoffice:profile.confirm_email',
    title: 'Confirm e-mail',
    when: 'email_verification',
  },
  {
    audience: 'backoffice',
    description: 'Read where your own account is signed in.',
    group: 'profile',
    key: 'backoffice:session.read',
    title: 'View sessions',
  },
  {
    audience: 'backoffice',
    description: 'Sign one of your own devices out.',
    group: 'profile',
    key: 'backoffice:session.revoke',
    title: 'Sign a device out',
  },
  {
    audience: 'backoffice',
    description: 'Sign every other device of yours out.',
    group: 'profile',
    key: 'backoffice:session.revoke_others',
    title: 'Sign other devices out',
  },
  {
    audience: 'backoffice',
    description: 'Read your own notifications.',
    group: 'profile',
    key: 'backoffice:notification.read',
    title: 'View notifications',
    when: 'notice_in_app',
  },
  {
    audience: 'backoffice',
    description: 'Mark one of your notifications read.',
    group: 'profile',
    key: 'backoffice:notification.mark_read',
    title: 'Mark a notification read',
    when: 'notice_in_app',
  },
  {
    audience: 'backoffice',
    description: 'Mark one of your notifications unread again.',
    group: 'profile',
    key: 'backoffice:notification.mark_unread',
    title: 'Mark a notification unread',
    when: 'notice_in_app',
  },
  {
    audience: 'backoffice',
    description: 'Mark all of your notifications read.',
    group: 'profile',
    key: 'backoffice:notification.mark_all_read',
    title: 'Mark every notification read',
    when: 'notice_in_app',
  },
  {
    audience: 'backoffice',
    description: 'Read which notices reach you, and where.',
    group: 'profile',
    key: 'backoffice:notification_preference.read',
    title: 'View notification preferences',
    when: 'notice_preference',
  },
  {
    audience: 'backoffice',
    description: 'Choose which notices reach you, and where.',
    group: 'profile',
    key: 'backoffice:notification_preference.update',
    title: 'Change notification preferences',
    when: 'notice_preference',
  },
  {
    audience: 'backoffice',
    description: 'Read every organization on the platform.',
    group: 'organization',
    key: 'backoffice:organization.read',
    title: 'View organizations',
    when: 'company',
  },
  {
    audience: 'backoffice',
    description: 'Create an organization and invite its first owner.',
    group: 'organization',
    key: 'backoffice:organization.create',
    title: 'Create organizations',
    when: 'company_invite_only',
  },
  {
    audience: 'backoffice',
    description: 'Invite the first owner of an organization nobody joined.',
    group: 'organization',
    key: 'backoffice:organization_invitation.create',
    title: 'Invite the first owner',
    when: 'company_invite_only',
  },
  {
    audience: 'backoffice',
    description:
      'Send an invitation of an organization again, with a new link.',
    group: 'organization',
    key: 'backoffice:organization_invitation.resend',
    title: 'Resend an organization’s invitations',
    when: 'company_invite_only',
  },
  {
    audience: 'backoffice',
    description: 'Withdraw a pending invitation of an organization.',
    group: 'organization',
    key: 'backoffice:organization_invitation.revoke',
    title: 'Revoke an organization’s invitations',
    when: 'company_invite_only',
  },
  {
    audience: 'backoffice',
    description: 'Close an organization to everyone in it.',
    group: 'organization',
    key: 'backoffice:organization.suspend',
    title: 'Suspend organizations',
    when: 'company',
  },
  {
    audience: 'backoffice',
    description: 'Open a suspended organization again.',
    group: 'organization',
    key: 'backoffice:organization.reinstate',
    title: 'Reinstate organizations',
    when: 'company',
  },
  {
    audience: 'backoffice',
    description: 'Read the members of the team.',
    group: 'member',
    key: 'backoffice:member.read',
    title: 'View members',
  },
  {
    audience: 'backoffice',
    description: 'Invite a person to the team.',
    group: 'member',
    key: 'backoffice:member.invite',
    title: 'Invite people',
  },
  {
    audience: 'backoffice',
    description: 'Send an invitation again, with a new link.',
    group: 'member',
    key: 'backoffice:invitation.resend',
    title: 'Resend invitations',
  },
  {
    audience: 'backoffice',
    description: 'Withdraw a pending invitation.',
    group: 'member',
    key: 'backoffice:invitation.revoke',
    title: 'Revoke invitations',
  },
  {
    audience: 'backoffice',
    description: 'Withdraw a person from the team.',
    group: 'member',
    key: 'backoffice:member.remove',
    title: 'Remove members',
  },
  {
    audience: 'backoffice',
    description: 'Change the role a member holds.',
    group: 'member',
    key: 'backoffice:member.change_role',
    title: 'Change member roles',
  },
  {
    audience: 'backoffice',
    description: 'Read every person on the platform.',
    group: 'user',
    key: 'backoffice:user.read',
    title: 'View people',
  },
  {
    audience: 'backoffice',
    description: 'Open an account for a customer.',
    group: 'user',
    key: 'backoffice:user.create',
    title: 'Register customers',
    when: 'customer_by_team',
  },
  {
    audience: 'backoffice',
    description: 'Read the roles of the team and of the customers.',
    group: 'role',
    key: 'backoffice:role.read',
    title: 'View roles',
  },
  {
    audience: 'backoffice',
    description: 'Create a role for the team or for the customers.',
    group: 'role',
    key: 'backoffice:role.create',
    title: 'Create roles',
    when: 'company',
  },
  {
    audience: 'backoffice',
    description: 'Create a role for the team.',
    group: 'role',
    key: 'backoffice:role.create',
    title: 'Create roles',
    when: '!company',
  },
  {
    audience: 'backoffice',
    description: 'Change the name and the permissions of a role.',
    group: 'role',
    key: 'backoffice:role.update',
    title: 'Edit roles',
  },
  {
    audience: 'backoffice',
    description: 'Delete a role that nobody holds.',
    group: 'role',
    key: 'backoffice:role.delete',
    title: 'Delete roles',
  },
  {
    audience: 'backoffice',
    description: 'Read what was done across the platform, and by whom.',
    group: 'audit',
    key: 'backoffice:audit.read',
    title: 'View history',
    when: 'audit',
  },
]

export function iamPermissionCatalogueOf(
  features: Features,
): readonly PermissionCatalogueEntry[] {
  return IAM_PERMISSIONS.filter(
    ({ key, when }) => when === undefined || holds(when, features, key),
  )
}

/** The catalogue of the audiences present, as the contract's source spells it. */
function renderDesignPermissions(
  audiences: readonly string[],
  features: Features,
): string {
  return iamPermissionCatalogueOf(features)
    .filter(({ audience }) => audiences.includes(audience))
    .map(
      ({ audience, description, group, key, title }) => `  {
    audience: '${audience}',
    description: '${description}',
    group: '${group}',
    key: '${key}',
    title: '${title}',
  },`,
    )
    .join('\n')
}

export type ContractTemplateContext = {
  features: Features
  /** Product audiences, beside the `auth` one every project has. */
  audiences: string[]
  /** Every locale the product ships: a person picks one on their profile. */
  locales: readonly SupportedLocale[]
  project: string
  /** The npm scope this repository's own packages live under. */
  scope: string
}

/** The audiences `create` writes, which carry the whole IAM surface. */
const BORN_AUDIENCES = [
  'console',
  'customer',
  'backoffice',
] as const

/** The applications the sign-in mocks answer to: the first is where a person signs up. */
function signInClientsOf(features: Features): readonly [
  string,
  ...string[],
] {
  return features.has('company')
    ? [
        'console',
      ]
    : [
        'customer',
        'backoffice',
      ]
}

function callbackName(client: string): string {
  return `${client.toUpperCase()}_CALLBACK`
}

/** Where `add audience` imports an audience's route contracts in the API's `src/contract/contract.ts`. */
export const AUDIENCE_CONTRACT_IMPORTS_MARKER =
  '// turystack:audience-contract-imports'

/** Where `add audience` spreads an audience's routes in the API's `src/contract/contract.ts`. */
export const AUDIENCE_CONTRACT_ROUTES_MARKER =
  '    // turystack:audience-contract-routes'

/** Where `add audience` adds the keys of its profile pair to the permission catalogue (`permission.constants.ts`). */
export const PERMISSION_KEYS_MARKER = '  // turystack:audience-permission-keys'

/** `profileConsoleRoutes`: the routes a route contract exports, by resource and audience (CTL-2). */
export function contractRoutesName(resource: string, audience: string): string {
  return `${resource}${pascalCase(audience)}Routes`
}

/**
 * What every step of the auth surface answers in a Design: the next step a
 * completed sign-in sends the browser to (a \`redirect\` to the application's
 * callback), and the pending authorization gone.
 */
function renderSignInMocks(context: ContractTemplateContext): string {
  const clients = signInClientsOf(context.features)
  const callbacks = clients
    .map(
      (client) =>
        `export const ${callbackName(client)} = '${devUrl(client, context.project)}${CALLBACK_PATH}'`,
    )
    .join('\n\n')

  return `import { failure } from '@turystack/nestjs-server/contract'

${callbacks}

export const SIGNED_IN = {
  next_action: {
    type: 'redirect' as const,
    url: \`\${${callbackName(clients[0])}}?code=design\`,
  },
}

export const EXPIRED = failure(
  401,
  'oauth.invalid_grant',
  'Este pedido expirou. Comece de novo a partir do aplicativo.',
)
`
}

/** Who is signed in, where, and what they may do — every signed-in audience's profile. */
function renderProfileWire(
  locales: readonly SupportedLocale[],
  scope: string,
): string {
  return `import { z } from 'zod'

// turystack:if sign_in_social
import { CanSchema } from '@turystack/fields'

import { userSocialIdentitySchema } from '${scope}/iam'
// turystack:end
// turystack:if company
import { organizationSchema } from '${scope}/iam'
// turystack:end
import {
  roleSchema,
  userAvatarUploadSchema,
  userSchema,
  userTimeZoneSchema,
} from '${scope}/iam'
// turystack:if workspaces
import { workspaceSchema } from '${scope}/iam'
// turystack:end

export const profileResponse = z
  .object({
// turystack:if workspaces
    workspace_id: workspaceSchema.shape.workspace_id.nullable().meta({
      description: 'Workspace the session acts in; null is all',
      example: null,
    }),
// turystack:end
    user: userSchema
      .pick({
        user_id: true,
        name: true,
        avatar_url: true,
// turystack:if email
        email: true,
// turystack:end
// turystack:if phone
        phone: true,
// turystack:end
        time_zone: true,
        locale: true,
      })
      .extend({
// turystack:if email
        email_verified: z.boolean().meta({
          description: 'Whether the address was verified',
          example: true,
        }),
// turystack:end
// turystack:if phone
        phone_verified: z.boolean().meta({
          description: 'Whether the phone was verified',
          example: false,
        }),
// turystack:end
// turystack:if sign_in_password
        has_password: z.boolean().meta({
          description: 'Whether the account has a password',
          example: true,
        }),
// turystack:end
// turystack:if sign_in_social
        social_identities: z
          .array(
            userSocialIdentitySchema
              .pick({
                user_social_identity_id: true,
                provider: true,
                provider_email: true,
                created_at: true,
              })
              .extend({
                can: CanSchema([
                  'unlink',
                ]),
              }),
          )
          .meta({
            description: 'Providers that sign the person in',
          }),
// turystack:end
      }),
// turystack:if company
    organization: organizationSchema
      .pick({
        organization_id: true,
        name: true,
        slug: true,
// turystack:if workspaces
        workspace_mode: true,
// turystack:end
        status: true,
      })
      .nullable(),
// turystack:end
// turystack:if workspaces
    workspaces: z.array(
      workspaceSchema.pick({
        workspace_id: true,
        name: true,
        slug: true,
        is_default: true,
      }),
    ),
// turystack:end
    role: roleSchema
      .pick({
        role_id: true,
        key: true,
        name: true,
      })
      .nullable(),
    permissions: z.array(z.string()).meta({
      description: 'Keys the session holds',
      example: [
// turystack:if company
        'console:profile.read',
// turystack:else
        'customer:profile.read',
// turystack:end
      ],
    }),
  })
  .meta({
    id: 'Profile',
  })

const LOCALES = [
${locales.map((locale) => `  '${locale}',`).join('\n')}
] as const

export const updateProfileBody = z
  .object({
    avatar_url: userAvatarUploadSchema.nullable().optional().meta({
      description: 'Upload key of a new photo; null removes it',
      example:
        'temp/usr_00UTbTGAj02vptbQdLyYx7M8/user-avatar/0193a2c5-9c3d-7bb0-8c22-3d4e5f6a7b02.png',
    }),
// turystack:if email && !email_proof
    email: userSchema.shape.email.optional().meta({
      description: 'Contact address; null removes it',
      example: 'ana@acme.com.br',
    }),
// turystack:end
    locale: userSchema.shape.locale
      .pipe(z.enum(LOCALES))
      .optional()
      .meta({
        description: 'Language the person reads in',
        example: '${locales[0] ?? 'en'}',
      }),
    name: userSchema.shape.name.optional().meta({
      description: 'Display name',
      example: 'Ana Ribeiro',
    }),
// turystack:if phone && !phone_proof
    phone: userSchema.shape.phone.optional().meta({
      description: 'E.164 phone; a change unverifies it',
      example: '+5511998877665',
    }),
// turystack:end
    time_zone: userTimeZoneSchema.optional(),
  })
  .strict()

export type ProfileResponse = z.infer<typeof profileResponse>

export type UpdateProfileBody = z.infer<typeof updateProfileBody>
`
}

/** Who a person is in a Design, and what one audience's profile routes answer there. */
function renderProfileMocks(
  context: ContractTemplateContext,
  audience: string,
): string {
  const locales = context.locales

  return `import {
  failure,
  type MockContext,
} from '@turystack/nestjs-server/contract'
import type { z } from 'zod'

// turystack:if company
import { iamExceptions } from '${context.scope}/iam'
// turystack:end
import type { PermissionGroup } from '${context.scope}/iam'

export type Profile = z.input<typeof profileResponse>

export function acmeProfile(): Profile {
  return {
// turystack:if workspaces
    workspace_id: null,
// turystack:end
    user: {
      user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
      name: 'Ana Ribeiro',
      avatar_url: null,
// turystack:if email
      email: 'ana@acme.com.br',
      email_verified: true,
// turystack:end
// turystack:if phone
      phone: '+5511998877665',
// turystack:end
// turystack:if phone_proof
      phone_verified: true,
// turystack:end
// turystack:if phone && !phone_proof
      phone_verified: false,
// turystack:end
// turystack:if sign_in_password
      has_password: true,
// turystack:end
// turystack:if sign_in_social
      social_identities: [
        {
          user_social_identity_id: 'usi_00UTbTGAT02vptbQdLyYx7M8',
          provider: '${contactTokensOf(context.features).__SOCIAL_PROVIDER__}',
          provider_email: 'ana@acme.com.br',
          created_at: new Date('2026-09-03T11:02:47.000Z'),
          can: {
// turystack:if sign_in_password || sign_in_code
            unlink: {
              allowed: true,
              reason: null,
            },
// turystack:else
            unlink: {
              allowed: false,
              reason: 'iam.last_sign_in_method',
            },
// turystack:end
          },
        },
      ],
// turystack:end
      time_zone: 'America/Sao_Paulo',
      locale: '${locales[0] ?? 'en'}',
    },
// turystack:if company
    organization: {
      organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
      name: 'Acme Viagens',
      slug: 'acme-viagens',
// turystack:if workspaces
      workspace_mode: 'multi',
// turystack:end
      status: 'active',
    },
// turystack:end
// turystack:if workspaces
    workspaces: [
      {
        workspace_id: 'wks_00UTbSSHa02u9JdR1lZSjsKO',
        name: 'Operações',
        slug: 'operacoes',
        is_default: true,
      },
      {
        workspace_id: 'wks_00UTbSUAG02x9PFtylfv9KaG',
        name: 'Financeiro',
        slug: 'financeiro',
        is_default: false,
      },
    ],
// turystack:end
    role: {
      role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
// turystack:if company
      key: 'owner',
      name: 'Proprietária',
// turystack:else
      key: 'customer',
      name: 'Cliente',
// turystack:end
    },
    permissions: [],
  }
}

export const DESIGN_PERMISSIONS: {
  audience: string
  description: string
  group: PermissionGroup
  key: string
  title: string
}[] = [
${renderDesignPermissions(
  [
    audience,
  ],
  context.features,
)}
]

export function heldKeys(audience: string): string[] {
  const keys = DESIGN_PERMISSIONS.filter(
    (permission) => permission.audience === audience,
  ).map((permission) => permission.key)

  return keys.length > 0
    ? keys
    : [
        \`\${audience}:profile.read\`,
        \`\${audience}:profile.update\`,
      ]
}

function signedIn(audience: string): Profile {
  return {
    ...acmeProfile(),
    permissions: heldKeys(audience),
  }
}

// turystack:if sign_in_password
function passwordless(profile: Profile): Profile {
  return {
    ...profile,
    user: {
      ...profile.user,
      has_password: false,
// turystack:if sign_in_social && !sign_in_code
      social_identities: profile.user.social_identities.map((identity) => ({
        ...identity,
        can: {
          unlink: {
            allowed: false,
            reason: 'iam.last_sign_in_method',
          },
        },
      })),
// turystack:end
    },
  }
}

// turystack:end
export function verifiedProfile(audience: string) {
  const profile = acmeProfile()

  return {
    ...profile,
    permissions: [
      \`\${audience}:profile.read\`,
      \`\${audience}:profile.update\`,
    ],
    user: {
      ...profile.user,
// turystack:if email
      email_verified: true,
// turystack:end
    },
  }
}

export function profileMocks(audience: string) {
  return {
    default: signedIn(audience),
// turystack:if workspaces
    empty: {
      ...signedIn(audience),
      workspaces: [],
    },
// turystack:end
// turystack:if company
    error: iamExceptions.organizationNotFound,
// turystack:else
    error: failure(
      401,
      'access.unauthorized',
      'Sua sessão terminou. Entre de novo.',
    ),
// turystack:end
// turystack:if sign_in_password
    passwordless: passwordless(signedIn(audience)),
// turystack:end
  }
}

function avatarUrlOf(user: Profile['user'], uploadKey: string): string {
  return \`https://files.acme.com/users/\${user.user_id}/user-avatar/\${user.user_id}/\${uploadKey.split('/').at(-1)}\`
}

export function updateProfileMocks(audience: string) {
  return {
    default: ({ body }: MockContext<z.output<typeof updateProfileBody>>) => {
      const profile = signedIn(audience)

      return {
        ...profile,
        user: {
          ...profile.user,
          ...body,
          avatar_url: body.avatar_url
            ? avatarUrlOf(profile.user, body.avatar_url)
            : null,
        },
      }
    },
    error: failure(
      400,
      'validation.invalid_payload',
      'Confira os campos e tente de novo.',
    ),
  }
}
`
}

/**
 * One audience's profile route contract, beside its profile controller, as
 * `create` and `add audience` both write it. Literal, as every route is:
 * `gate:contract-drift` reads the audience, the method and the path of each
 * `defineRoute` without running it.
 */
function renderAudienceProfileContract(
  audience: string,
  scope: string,
  namespace = audience,
): string {
  return `import { defineRoute } from '@turystack/nestjs-server/contract'
import {
  StorageObjectNotFoundError,
  StorageUploadNotOwnedError,
} from '@turystack/nestjs-storage'

// turystack:if company
import { iamExceptions } from '${scope}/iam'
// turystack:end

export const ${contractRoutesName('profile', audience)} = [
  defineRoute({
    audience: '${audience}',
// turystack:if company
    description:
      'The signed-in person, the organization they are acting for, and the permissions they hold there.',
    exceptions: [
      iamExceptions.organizationNotFound,
    ],
// turystack:else
    description: 'The signed-in person, their role and the permissions it grants.',
    exceptions: [],
// turystack:end
    kind: 'read',
    method: 'GET',
    mocks: profileMocks('${namespace}'),
    operationId: 'getProfile',
    path: 'profile',
    response: profileResponse,
    summary: 'Get Profile',
    tag: 'Profile',
  }),
  defineRoute({
    audience: '${audience}',
    body: updateProfileBody,
    description: 'Changes the parts of the profile a person owns.',
    exceptions: [
      StorageObjectNotFoundError,
      StorageUploadNotOwnedError,
    ],
    kind: 'update',
    method: 'PATCH',
    mocks: updateProfileMocks('${namespace}'),
    operationId: 'updateProfile',
    path: 'profile',
    response: profileResponse,
    summary: 'Update Profile',
    tag: 'Profile',
  }),
]
`
}

const SIGN_OUT_ROUTE = (audience: string) => `  defineRoute({
    access: 'public',
    audience: '${audience}',
    body: emptyBody,
    description: 'Revokes the refresh token and expires the session cookies.',
    exceptions: [],
    impact: 'none',
    method: 'POST',
    mocks: signOutMocks(),
    operationId: 'signOut',
    path: 'session:sign-out',
    summary: 'Sign Out',
    tag: 'Session',
  }),`

const SESSION_ROUTES = (audience: string) => `  defineRoute({
    audience: '${audience}',
    description: 'Lists the active sessions, most recently used first.',
    exceptions: [],
    method: 'GET',
    mocks: sessions.list,
    operationId: 'listSessions',
    path: 'sessions',
    query: sessionListQuery,
    response: sessionListResponse,
    summary: 'List Sessions',
    tag: 'Session',
  }),
  defineRoute({
    audience: '${audience}',
    can: 'none',
    description: 'Signs out one session.',
    exceptions: [
      iamExceptions.sessionNotFound,
    ],
    impact: 'none',
    method: 'DELETE',
    mocks: sessions.revoke,
    operationId: 'revokeSession',
    path: 'sessions/{session_id}',
    pathParameters: sessionPathParameters,
    summary: 'Revoke Session',
    tag: 'Session',
  }),
  defineRoute({
    audience: '${audience}',
    body: emptyBody,
    description: 'Signs out every other session.',
    exceptions: [],
    impact: 'none',
    method: 'POST',
    mocks: sessions.revokeOthers,
    operationId: 'revokeOtherSessions',
    path: 'sessions:revoke-others',
    removes: {
      current: false,
    },
    response: revokedSessionsResponse,
    summary: 'Revoke Other Sessions',
    tag: 'Session',
  }),`

/** The console's switches: another organization of the person, and a workspace of this one. */
const SWITCH_SESSION = {
  body: `export const switchSessionBody = z
  .object({
    organization_id: organizationSchema.shape.organization_id.meta({
      description: 'Organization to act for',
      example: 'org_00UTbS6uO030GzsnP45TGzmy',
    }),
  })
  .strict()

export type SwitchSessionBody = z.infer<typeof switchSessionBody>

// turystack:if workspaces
export const switchWorkspaceBody = z
  .object({
    workspace_id: workspaceSchema.shape.workspace_id.nullable().meta({
      description: 'Workspace; null acts across the organization',
      example: 'wks_00UTbSUAG02x9PFtylfv9KaG',
    }),
  })
  .strict()

export type SwitchWorkspaceBody = z.infer<typeof switchWorkspaceBody>

// turystack:end
`,
  route: `  defineRoute({
    audience: 'console',
    body: switchSessionBody,
    description: 'Moves the session to another organization.',
    exceptions: [
      iamExceptions.outOfScope,
    ],
    impact: 'none',
    method: 'POST',
    mocks: {
      default: {
        ...acmeProfile(),
        permissions: [
          'console:profile.read',
          'console:profile.update',
        ],
      },
      denied: iamExceptions.outOfScope,
    },
    operationId: 'switchSession',
    path: 'session:switch',
    response: profileResponse,
    status: 200,
    summary: 'Switch Session',
    tag: 'Session',
  }),
// turystack:if workspaces
  defineRoute({
    audience: 'console',
    body: switchWorkspaceBody,
    description: 'Moves the session to a workspace or the whole organization.',
    exceptions: [
      iamExceptions.outOfScope,
    ],
    impact: 'none',
    method: 'POST',
    mocks: {
      default: {
        ...acmeProfile(),
        permissions: [
          'console:profile.read',
          'console:profile.update',
        ],
        workspace_id: 'wks_00UTbSUAG02x9PFtylfv9KaG',
      },
      denied: iamExceptions.outOfScope,
    },
    operationId: 'switchWorkspace',
    path: 'session:switch-workspace',
    response: profileResponse,
    status: 200,
    summary: 'Switch Workspace',
    tag: 'Session',
  }),
// turystack:end
`,
}

/**
 * One audience's session route contract, beside its session controller.
 * Every signed-in audience signs out; one `create` writes lists and revokes
 * the person's sessions too, and the console switches the organization the
 * session acts for. An audience `add audience` writes keeps the sign-out alone.
 */
function renderAudienceSessionContract(
  audience: string,
  scope: string,
  options: {
    sessions: boolean
  } = {
    sessions: false,
  },
): string {
  const switches = options.sessions && audience === 'console'
  const imports = [
    switches
      ? `import { defineRoute } from '@turystack/nestjs-server/contract'
import { z } from 'zod'`
      : "import { defineRoute } from '@turystack/nestjs-server/contract'",
    '',
    switches
      ? `import { iamExceptions, organizationSchema } from '${scope}/iam'
// turystack:if workspaces
import { workspaceSchema } from '${scope}/iam'
// turystack:end`
      : options.sessions
        ? `import { iamExceptions } from '${scope}/iam'`
        : '',
    '',
    ...(switches
      ? [
          `import { acmeProfile, profileResponse } from '${routeContractModule(audience, 'profile')}'`,
        ]
      : []),
  ]

  return `${imports.join('\n')}

${switches ? SWITCH_SESSION.body : ''}${options.sessions ? 'const sessions = sessionMocks()\n\n' : ''}export const ${contractRoutesName('session', audience)} = [
${SIGN_OUT_ROUTE(audience)}
${switches ? `${SWITCH_SESSION.route}\n` : ''}${options.sessions ? `${SESSION_ROUTES(audience)}\n` : ''}]
`
}

/** One audience's password contract: the signed-in person sets a new one. */
function renderAudiencePasswordContract(
  audience: string,
  scope: string,
): string {
  return `import { defineRoute, failure } from '@turystack/nestjs-server/contract'

import { iamExceptions } from '${scope}/iam'

export const ${contractRoutesName('password', audience)} = [
  defineRoute({
    audience: '${audience}',
    body: changePasswordBody,
    description: 'Sets a new password and signs out the other sessions.',
    exceptions: [
      iamExceptions.currentPasswordIncorrect,
    ],
    impact: 'none',
    method: 'POST',
    mocks: {
      denied: iamExceptions.currentPasswordIncorrect,
      error: failure(
        400,
        'validation.invalid_payload',
        'Escolha uma senha mais forte.',
      ),
    },
    operationId: 'changePassword',
    path: 'profile:change-password',
    summary: 'Change Password',
    tag: 'User',
  }),
]
`
}

/** One audience's verification contract: a code to the contact, then the code back. */
function renderAudienceVerificationContract(
  audience: string,
  scope: string,
): string {
  return `import {
  defineRoute,
  failure,
  type MockContext,
} from '@turystack/nestjs-server/contract'

import { iamExceptions } from '${scope}/iam'

import { profileResponse, verifiedProfile } from '${routeContractModule(audience, 'profile')}'

export const ${contractRoutesName('verification', audience)} = [
// turystack:if email_verification
  defineRoute({
    audience: '${audience}',
    body: verificationCodeBody,
    description:
      'Sends a code to the e-mail of the profile, to verify it.',
    exceptions: [
      iamExceptions.otpLimitExceeded,
    ],
    impact: 'none',
    method: 'POST',
    mocks: {
      denied: iamExceptions.otpLimitExceeded,
      error: failure(
        400,
        'validation.invalid_payload',
        'O código vai para o e-mail.',
      ),
    },
    operationId: 'sendVerificationCode',
    path: 'profile:send-verification-code',
    response: requestCodeResponse,
    summary: 'Send Verification Code',
    tag: 'Profile',
  }),
  defineRoute({
    audience: '${audience}',
    body: verificationBody,
    description:
      'Verifies the e-mail with the code sent to it.',
    exceptions: [
      iamExceptions.verificationFailed,
    ],
    impact: 'none',
    method: 'POST',
    mocks: {
      default: verifiedProfile('${audience}'),
      denied: iamExceptions.verificationFailed,
      error: failure(
        400,
        'validation.invalid_payload',
        'Informe o código de seis dígitos.',
      ),
    },
    operationId: 'verifyContact',
    path: 'profile:verify-contact',
    response: profileResponse,
    status: 200,
    summary: 'Verify Contact',
    tag: 'Profile',
  }),
// turystack:end
// turystack:if email_proof
  defineRoute({
    audience: '${audience}',
    body: emailChangeBody,
    description:
      'Sends a code to the new e-mail, to prove it before the account moves to it.',
    exceptions: [
      iamExceptions.emailUnchanged,
      iamExceptions.otpLimitExceeded,
    ],
    impact: 'none',
    method: 'POST',
    mocks: {
      error: failure(
        400,
        'validation.invalid_payload',
        'Informe um e-mail válido.',
      ),
    },
    operationId: 'requestEmailChange',
    path: 'profile:request-email-change',
    response: requestCodeResponse,
    summary: 'Request Email Change',
    tag: 'Profile',
  }),
  defineRoute({
    audience: '${audience}',
    body: emailChangeConfirmationBody,
    description: 'Moves the account to the new e-mail with the code sent to it.',
    exceptions: [
      iamExceptions.emailTaken,
      iamExceptions.verificationFailed,
    ],
    impact: 'none',
    method: 'POST',
    mocks: {
      default: ({ body }: MockContext<unknown>) => {
        const profile = verifiedProfile('${audience}')

        return {
          ...profile,
          user: {
            ...profile.user,
            email: (body as EmailChangeConfirmationBody).email,
          },
        }
      },
      error: failure(
        400,
        'validation.invalid_payload',
        'Informe o código de seis dígitos.',
      ),
    },
    operationId: 'confirmEmailChange',
    path: 'profile:confirm-email-change',
    response: profileResponse,
    status: 200,
    summary: 'Confirm Email Change',
    tag: 'Profile',
  }),
// turystack:end
// turystack:if phone_proof
  defineRoute({
    audience: '${audience}',
    body: phoneChangeBody,
    description:
      'Sends a code to the new phone, to prove it before the account moves to it.',
    exceptions: [
      iamExceptions.phoneUnchanged,
      iamExceptions.otpLimitExceeded,
    ],
    impact: 'none',
    method: 'POST',
    mocks: {
      error: failure(
        400,
        'validation.invalid_payload',
        'Informe um telefone válido.',
      ),
    },
    operationId: 'requestPhoneChange',
    path: 'profile:request-phone-change',
    response: requestCodeResponse,
    summary: 'Request Phone Change',
    tag: 'Profile',
  }),
  defineRoute({
    audience: '${audience}',
    body: phoneChangeConfirmationBody,
    description: 'Moves the account to the new phone with the code sent to it.',
    exceptions: [
      iamExceptions.phoneTaken,
      iamExceptions.verificationFailed,
    ],
    impact: 'none',
    method: 'POST',
    mocks: {
      default: ({ body }: MockContext<unknown>) => {
        const profile = verifiedProfile('${audience}')

        return {
          ...profile,
          user: {
            ...profile.user,
            phone: (body as PhoneChangeConfirmationBody).phone,
          },
        }
      },
      error: failure(
        400,
        'validation.invalid_payload',
        'Informe o código de seis dígitos.',
      ),
    },
    operationId: 'confirmPhoneChange',
    path: 'profile:confirm-phone-change',
    response: profileResponse,
    status: 200,
    summary: 'Confirm Phone Change',
    tag: 'Profile',
  }),
// turystack:end
]
`
}

/** The route contract beside a controller: `controllers/<audience>/iam/<resource>/`. */
export function routeContractPath(audience: string, resource: string): string {
  return `src/controllers/${audience}/iam/${resource}/${resource}.controller.contract.ts`
}

/** How the API imports a route contract: by its alias, from any folder. */
export function routeContractModule(
  audience: string,
  resource: string,
): string {
  return `@/${routeContractPath(audience, resource).slice('src/'.length, -'.ts'.length)}.js`
}

const IMPORT_STATEMENT = /^import (type )?\{([^}]*)\} from '([^']+)'\n/gmu

/**
 * One module out of several sources, as the API keeps them: every import
 * merged by the module it names — a name imported for its value once is a
 * value import — the bodies in the order given: a contract's declarations
 * come ahead of its routes, so each route reads a schema already declared.
 * A source imports nothing from the module it lands in; it reads a sibling
 * declaration by its name.
 */
export function mergeModules(sources: readonly string[]): string {
  const imports = new Map<string, Map<string, boolean>>()
  const bodies = sources.map((source) =>
    source
      .replace(
        IMPORT_STATEMENT,
        (_statement, typeOnly: string | undefined, names: string, module) => {
          const merged = imports.get(module) ?? new Map<string, boolean>()

          for (const entry of names.split(',')) {
            const name = entry.trim()

            if (name === '') {
              continue
            }

            const bare = name.replace(/^type\s+/u, '')
            const isType = typeOnly !== undefined || bare !== name

            merged.set(bare, (merged.get(bare) ?? true) && isType)
          }

          imports.set(module, merged)

          return ''
        },
      )
      .trim(),
  )
  const statements = [
    ...imports,
  ].map(([module, names]) => {
    const entries = [
      ...names,
    ].sort(([left], [right]) => left.localeCompare(right))
    const typesOnly = entries.every(([, isType]) => isType)
    const list = entries
      .map(([name, isType]) => (isType && !typesOnly ? `type ${name}` : name))
      .join(', ')

    return `import ${typesOnly ? 'type ' : ''}{ ${list} } from '${module}'`
  })

  return `${statements.join('\n')}\n\n${bodies.filter((body) => body !== '').join('\n\n')}\n`
}

type ContractDeclaration =
  | IamContractDeclaration
  | 'profileMocks'
  | 'profileResponse'
  | 'signInMocks'

/**
 * What each route contract declares ahead of its routes, by audience and
 * resource: a declaration the routes and controllers of that audience read
 * and the domain's entities do not give whole. An audience reads only its
 * own contracts (`gate:audience-imports`), so a declaration two audiences
 * read is written in both, each rendered for its own audience.
 */
const CONTRACT_DECLARATIONS: Record<
  string,
  Record<string, readonly ContractDeclaration[]>
> = {
  auth: {
    organization: [
      'ownOrganizations',
      'ownOrganizationItem',
    ],
    session: [
      'nextActionResponse',
      'requestCodeResponse',
      'signInMocks',
    ],
  },
  backoffice: {
    member: [
      'memberList',
    ],
    organization: [
      'organizationResponse',
      'organizationMock',
    ],
    password: [
      'changePasswordBody',
    ],
    profile: [
      'profileResponse',
      'profileMocks',
    ],
    session: [
      'emptyBody',
      'sessionList',
      'sessionMocks',
      'signOutMocks',
    ],
    verification: [
      'verificationBodies',
      'requestCodeResponse',
    ],
  },
  console: {
    member: [
      'memberList',
      'ownOrganizationItem',
    ],
    organization: [
      'organizationResponse',
      'organizationMock',
      'ownOrganizations',
    ],
    password: [
      'changePasswordBody',
    ],
    profile: [
      'profileResponse',
      'profileMocks',
    ],
    session: [
      'emptyBody',
      'nextActionResponse',
      'sessionList',
      'sessionMocks',
      'signOutMocks',
    ],
    verification: [
      'verificationBodies',
      'requestCodeResponse',
    ],
  },
  customer: {
    password: [
      'changePasswordBody',
    ],
    profile: [
      'profileResponse',
      'profileMocks',
    ],
    session: [
      'emptyBody',
      'sessionList',
      'sessionMocks',
      'signOutMocks',
    ],
    verification: [
      'verificationBodies',
      'requestCodeResponse',
    ],
  },
}

/** What an audience `add audience` writes declares: its profile and its sign-out. */
const ADDED_AUDIENCE_DECLARATIONS: Record<
  string,
  readonly ContractDeclaration[]
> = {
  profile: [
    'profileResponse',
    'profileMocks',
  ],
  session: [
    'emptyBody',
    'signOutMocks',
  ],
}

const ROUTE_CONTRACT_FILE =
  /^src\/controllers\/([a-z][a-z0-9-]*)\/(?:iam|audit)\/([a-z][a-z0-9-]*)\//u

/**
 * One route contract, whole: the declarations its audience holds there, each
 * rendered for that audience, then its routes, merged into one module.
 */
function renderRouteContract(
  context: ContractTemplateContext,
  file: string,
  routes: string,
  born = true,
): string {
  const [, audience = '', resource = ''] = ROUTE_CONTRACT_FILE.exec(file) ?? []
  const held =
    (born ? CONTRACT_DECLARATIONS[audience] : ADDED_AUDIENCE_DECLARATIONS)?.[
      resource
    ] ?? []
  const declarations: Record<
    ContractDeclaration,
    (audience: string) => string
  > = {
    ...renderIamContractDeclarations(
      context.scope,
      signInClientsOf(context.features)[0],
      sessionMethodsOf(context.features),
    ),
    profileMocks: (holder) => renderProfileMocks(context, holder),
    profileResponse: () => renderProfileWire(context.locales, context.scope),
    signInMocks: () => renderSignInMocks(context),
  }

  return mergeModules(
    [
      ...held.map((declaration) => declarations[declaration](audience)),
      routes,
    ].map(
      (source) => resolveConditions(source, context.features, file) as string,
    ),
  )
}

/**
 * The route contracts of the audiences present, beside their controllers:
 * what `templates/iam-api` holds, kept to the audiences present, and each born audience's four — profile, session, password,
 * verification — each with the declarations its audience reads.
 */
function renderAudienceContracts(
  context: ContractTemplateContext,
): GeneratedFiles {
  const scope = context.scope
  const born = BORN_AUDIENCES.filter((audience) =>
    context.audiences.includes(audience),
  )
  const routes: [
    string,
    string,
  ][] = [
    ...Object.entries(
      iamRouteContractSources(context.features, context.audiences, {
        __SCOPE__: scope,
        ...contactTokensOf(context.features),
      }),
    ),
    ...born.flatMap(
      (
        audience,
      ): [
        string,
        string,
      ][] => [
        ...(context.features.has('sign_in_password')
          ? [
              [
                routeContractPath(audience, 'password'),
                renderAudiencePasswordContract(audience, scope),
              ] as [
                string,
                string,
              ],
            ]
          : []),
        [
          routeContractPath(audience, 'profile'),
          renderAudienceProfileContract(audience, scope),
        ],
        [
          routeContractPath(audience, 'session'),
          renderAudienceSessionContract(audience, scope, {
            sessions: true,
          }),
        ],
        [
          routeContractPath(audience, 'verification'),
          renderAudienceVerificationContract(audience, scope),
        ],
      ],
    ),
  ]

  return Object.fromEntries(
    routes.map(([file, source]) => [
      file,
      renderRouteContract(context, file, source),
    ]),
  )
}

/**
 * The two route contracts `add audience` writes beside the controllers it
 * writes: the profile and the sign-out, each with its own declarations.
 */
export function renderAddedAudienceContracts(
  context: ContractTemplateContext,
  audience: string,
  namespace = audience,
): GeneratedFiles {
  const profile = routeContractPath(audience, 'profile')
  const session = routeContractPath(audience, 'session')

  return {
    [profile]: renderRouteContract(
      context,
      profile,
      renderAudienceProfileContract(audience, context.scope, namespace),
      false,
    ),
    [session]: renderRouteContract(
      context,
      session,
      renderAudienceSessionContract(audience, context.scope),
      false,
    ),
  }
}

/** The order audiences' routes are registered in: sign-in first, then each audience. */
function audienceOrder(file: string, audiences: readonly string[]): number {
  const audience =
    /^src\/controllers\/([a-z-]+)\/(?:iam|audit)\//u.exec(file)?.[1] ?? ''

  return audience === 'auth' ? -1 : audiences.indexOf(audience)
}

/** `src/controllers/console/iam/role/role.controller.contract.ts` → the module path and the routes it exports. */
function routeExports(files: GeneratedFiles): {
  file: string
  module: string
  names: string[]
}[] {
  return Object.entries(files)
    .filter(([file]) => file.endsWith('.controller.contract.ts'))
    .map(([file, contents]) => ({
      file,
      module: `@/${file.slice('src/'.length, -'.ts'.length)}.js`,
      names: [
        ...contents.matchAll(/^export const (\w+Routes) =/gmu),
      ].map((match) => match[1] as string),
    }))
}

/** Every route of every route contract, registered once: the contract the API and the Design share. */
function renderContract(
  scope: string,
  audiences: readonly string[],
  files: GeneratedFiles,
  callbacks: readonly string[],
  features: Features,
): string {
  const localized = features.has('localized_content')
  const notices = features.has('notice_preference')
  const exports = routeExports(files).sort((left, right) => {
    const audienceDifference =
      audienceOrder(left.file, audiences) - audienceOrder(right.file, audiences)

    if (audienceDifference) {
      return audienceDifference
    }

    return left.file.localeCompare(right.file)
  })

  const signInModule = routeContractModule('auth', 'session')

  return `import { brand } from '${scope}/brand'
${localized ? `import { CONTENT_LOCALES } from '${scope}/database'\n` : ''}import { AUDIENCE_ACCESS } from '${scope}/iam'
${notices ? "import { notificationRoutes } from '@turystack/nestjs-notifications/contract'\n" : ''}import { allowRedirectOrigins } from '@turystack/nestjs-oauth/contract'
import { defineContract } from '@turystack/nestjs-server/contract'
import { storageRoutes } from '@turystack/nestjs-storage/contract'

${exports
  .map((entry) => {
    const names = [
      ...entry.names,
      ...(entry.module === signInModule ? callbacks : []),
    ].sort()

    return `import { ${names.join(', ')} } from '${entry.module}'`
  })
  .join('\n')}
import { oauthAuthRoutes } from '@/contract/routes/oauth.js'
${notices ? "import { notificationAudiences } from '@/notifications/notification.audiences.js'\n" : ''}import { storageContexts } from '@/storage/storage.contexts.js'
${AUDIENCE_CONTRACT_IMPORTS_MARKER}

/*
 * The sign-in mocks answer a \`redirect\` to an application's callback in full.
 * A redirect is checked against the origins \`OAuthModule\` registers at boot,
 * and the contract alone — the Design, the OpenAPI, the mock gate — boots no
 * module: it lists the origins its own mocks name. The running API never
 * imports this file, so production keeps only the origins of its clients.
 */
allowRedirectOrigins([
${callbacks.map((callback) => `  new URL(${callback}).origin,`).join('\n')}
])

/**
 * Every route the API serves, each declared beside its controller.
 * \`design.ts\` serves it as the mock, \`openapi.ts\`
 * writes each audience's document from it, \`turystack-proof structure\` runs
 * every mock against its schema and holds every operation to an E2E test (or
 * to \`e2e/scenarios.exempt.ts\`), and the E2E suite refuses an API that
 * publishes anything else.
 *
 * \`access\` is what \`AccessModule\` guards by: each route's 401, 403 and
 * \`security\` derive from it, and no route writes them.
 */
export const contract = defineContract({
  access: AUDIENCE_ACCESS,
${localized ? '  locales: CONTENT_LOCALES,\n' : ''}  routes: [
    ...oauthAuthRoutes,
${notices ? '    ...notificationRoutes(notificationAudiences),\n' : ''}    ...storageRoutes(storageContexts),
${exports
  .flatMap((entry) => entry.names.map((name) => `    ...${name},`))
  .join('\n')}
${AUDIENCE_CONTRACT_ROUTES_MARKER}
  ],
  title: brand.name,
})
`
}

/**
 * The operations no E2E test can call, each with the reason, in the suite's
 * own folder: `gate:scenario-coverage` reads them from here, and the
 * contract, which ships, carries none.
 */
const SCENARIO_EXEMPTIONS = `/**
 * The operations no E2E test can call, and why. Only a \`default\` is ever
 * listed: a refusal is asserted in the domain. The list stays as short as the
 * truth: \`gate:scenario-coverage\` fails on one a test does call, or one the
 * contract no longer declares.
 */
export const unreproducibleScenarios = {
// turystack:if !account_form
  '@auth.acceptInvitation:default':
    'only a provider accepts one, and it signs the ID token: an E2E test holds no provider key and mocks nothing',
// turystack:end
// turystack:if sign_in_social
  '@auth.signInWithProvider:default':
    'the provider signs the ID token, and an E2E test holds no provider key and mocks nothing',
// turystack:end
// turystack:if company
  '@auth.createTransaction:default':
    'only a registered native client starts one, and the run signs in through the sites alone',
  '@auth.refreshSession:default':
    'only a native client holds a refresh token in its hands, and the run signs in through the sites alone',
// turystack:end
}
`

/** What makes the Design answer the shipped roles in the reader's language, as the API does. */
function shippedRoleWordsFiles(scope: string): GeneratedFiles {
  return {
    'src/contract/document/shipped-role-words.test.ts': `import { CONTENT_LOCALES } from '${scope}/database'
import { mockShippedRoleTexts } from '${scope}/iam'
import type { Contract, MockContext } from '@turystack/nestjs-server/contract'
import { describe, expect, it } from 'vitest'

import { withShippedRoleWords } from '@/contract/document/shipped-role-words.js'

const [shipped] = [
  ...mockShippedRoleTexts().values(),
]

const own = {
  key: 'atendimento',
  name: 'Atendimento',
}

function answerOf(mock: unknown, locale: string) {
  const [route] = withShippedRoleWords({
    routes: [
      {
        mocks: {
          default: mock,
        },
      },
    ],
  } as unknown as Contract).routes
  const answer = route?.mocks.default as (
    context: Pick<MockContext<unknown>, 'locale'>,
  ) => unknown

  return answer({
    locale,
  })
}

describe('withShippedRoleWords', () => {
  it.each([
    ...CONTENT_LOCALES,
  ])('answers a shipped role in %s, wherever it is nested', (locale) => {
    const role = {
      description: 'Any',
      key: shipped?.key,
      name: 'Any',
    }

    expect(
      answerOf(
        () => ({
          data: [
            {
              role,
            },
            {
              role: own,
            },
          ],
        }),
        locale,
      ),
    ).toEqual({
      data: [
        {
          role: {
            ...role,
            description: shipped?.description[locale],
            name: shipped?.name[locale],
          },
        },
        {
          role: own,
        },
      ],
    })
  })

  it('leaves anything else the very same object', () => {
    const answer = {
      at: new Date('2026-09-07T09:41:33.000Z'),
      role: own,
    }

    expect(answerOf(answer, CONTENT_LOCALES[0])).toBe(answer)
  })
})
`,
    'src/contract/document/shipped-role-words.ts': `import {
  CONTENT_LOCALES,
  CONTENT_REFERENCE_LOCALE,
  type ContentLocale,
} from '${scope}/database'
import { mockShippedRoleTexts } from '${scope}/iam'
import type { Contract, MockContext } from '@turystack/nestjs-server/contract'
import { isRecord, mapValues } from '@turystack/utils'

const SHIPPED: ReadonlyMap<
  unknown,
  Record<'description' | 'name', Record<ContentLocale, string>>
> = mockShippedRoleTexts()

function inLocale(value: unknown, locale: ContentLocale): unknown {
  if (Array.isArray(value)) {
    const items = value.map((item) => inLocale(item, locale))

    return items.some((item, index) => item !== value[index]) ? items : value
  }

  if (!isRecord(value) || Object.getPrototypeOf(value) !== Object.prototype) {
    return value
  }

  const words = SHIPPED.get(value.key)

  if (words && typeof value.name === 'string') {
    return {
      ...value,
      ...(typeof value.description === 'string' && {
        description: words.description[locale],
      }),
      name: words.name[locale],
    }
  }

  const read = mapValues(value, (item) => inLocale(item, locale))
  const changed = Object.keys(read).some((field) => read[field] !== value[field])

  return changed ? read : value
}

/** The contract with the shipped roles answered in the request's language, as the API reads them. */
export function withShippedRoleWords(contract: Contract): Contract {
  return {
    ...contract,
    routes: contract.routes.map((route) => ({
      ...route,
      mocks: mapValues(
        route.mocks,
        (mock) => (context: MockContext<unknown>) => {
          const locale =
            CONTENT_LOCALES.find((candidate) => candidate === context.locale) ??
            CONTENT_REFERENCE_LOCALE

          return inLocale(
            typeof mock === 'function'
              ? (mock as (asked: MockContext<unknown>) => unknown)(context)
              : mock,
            locale,
          )
        },
      ),
    })),
  }
}
`,
  }
}

/**
 * The contract, at the two edges it belongs to.
 *
 * `domain` is what `domains/iam` adds: its entity schemas, one per aggregate,
 * the only schemas a domain declares. `api` is what `apps/api` adds: the route
 * contract beside each controller — its routes, requests, responses and mocks,
 * picked from those entities — and the three files of `src/contract/` that
 * assemble them: `contract.ts` (every route, the seed), `openapi.ts` (each
 * audience's document, what each SDK is generated from) and `design.ts` (the mock a Design
 * runs on). The operations no E2E can call are the suite's
 * (`e2e/scenarios.exempt.ts`).
 * The domain imports nothing from the API; the API imports the domain's
 * schemas and its catalogue, so a route declares the codes it answers. The
 * frontends never import either: they read the OpenAPI document through the
 * generated SDK, which is why the mock can stand in for the API unchanged.
 */
export function generateContractFiles(context: ContractTemplateContext): {
  api: GeneratedFiles
  domain: GeneratedFiles
} {
  const contracts = renderAudienceContracts(context)
  const [signInClient] = signInClientsOf(context.features)
  const localized = context.features.has('localized_content')

  return {
    api: {
      ...contracts,
      'e2e/scenarios.exempt.ts': resolveConditions(
        SCENARIO_EXEMPTIONS,
        context.features,
        'e2e/scenarios.exempt.ts',
      ) as string,
      'src/contract/contract.ts': renderContract(
        context.scope,
        context.audiences,
        contracts,
        signInClientsOf(context.features).map(callbackName),
        context.features,
      ),
      'src/contract/design.ts': `import { serveContract } from '@turystack/nestjs-server/contract'

import { ${callbackName(signInClient)} } from '${routeContractModule('auth', 'session')}'

import { contract } from '@/contract/contract.js'
${localized ? "import { withShippedRoleWords } from '@/contract/document/shipped-role-words.js'\n" : ''}
/**
 * The API a Design runs on: the contract's mocks, under the API's portless
 * name, so a frontend changes no variable between the Design and the real
 * API. Nothing here boots Nest or reads a database; the domains it picks its
 * schemas from are built first (\`pnpm design\`).
 */
await serveContract(${localized ? 'withShippedRoleWords(contract)' : 'contract'}, {
  session: {
    client_id: '${signInClient}',
    redirect_uri: ${callbackName(signInClient)},
  },
})
`,
      ...(localized ? shippedRoleWordsFiles(context.scope) : {}),
      'src/contract/openapi.ts': `import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { audiencesOf, contractDocument } from '@turystack/nestjs-server/contract'

import { contract } from '@/contract/contract.js'

const output = resolve(import.meta.dirname, '../../openapi')

/**
 * One OpenAPI document per audience, written from the contract: what each
 * frontend's SDK is generated from, with no server and no resolvable
 * \`*.localhost\`. Written whole, so a removed audience leaves no file behind.
 */
rmSync(output, {
  force: true,
  recursive: true,
})
mkdirSync(output, {
  recursive: true,
})

for (const audience of audiencesOf(contract)) {
  writeFileSync(
    resolve(output, \`\${audience}.json\`),
    \`\${JSON.stringify(contractDocument(contract, audience), null, 2)}\\n\`,
  )
}
`,
    },
    // The entity schemas are the domain's own files (`templates/iam`).
    domain: {},
  }
}
