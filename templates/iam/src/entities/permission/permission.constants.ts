import type {
  AudienceAccess,
  PermissionEntry,
} from '@/entities/permission/permission.types.js'

// Every permission key the product ships, `<audience>:<resource>.<action>`.
export const PERMISSION_KEYS = [
  'console:profile.read',
  'console:profile.update',
// turystack:if email_proof
  'console:profile.change_email',
  'console:profile.confirm_email_change',
// turystack:end
// turystack:if phone_proof
  'console:profile.change_phone',
  'console:profile.confirm_phone_change',
// turystack:end
// turystack:if sign_in_password
  'console:profile.change_password',
// turystack:end
  'console:profile.delete_account',
// turystack:if sign_in_social
  'console:profile.unlink_social_identity',
// turystack:end
// turystack:if email_verification
  'console:profile.verify_email',
  'console:profile.confirm_email',
// turystack:end
  'console:session.read',
  'console:session.switch',
// turystack:if workspaces
  'console:session.switch_workspace',
// turystack:end
  'console:session.revoke',
  'console:session.revoke_others',
// turystack:if notice_in_app
  'console:notification.read',
  'console:notification.mark_read',
  'console:notification.mark_unread',
  'console:notification.mark_all_read',
// turystack:end
// turystack:if notice_preference
  'console:notification_preference.read',
  'console:notification_preference.update',
// turystack:end
  'console:organization.list',
// turystack:if open_sign_up
  'console:organization.create',
// turystack:end
  'console:organization.read',
  'console:organization.update',
  'console:organization.delete',
// turystack:if workspaces
  'console:workspace.create',
  'console:workspace.read',
  'console:workspace.update',
  'console:workspace.delete',
// turystack:end
  'console:member.read',
  'console:member.invite',
  'console:invitation.resend',
  'console:invitation.revoke',
  'console:member.remove',
  'console:member.change_role',
  'console:role.read',
  'console:role.create',
  'console:role.update',
  'console:role.delete',
// turystack:if audit
  'console:audit.read',
// turystack:end
  'backoffice:profile.read',
  'backoffice:profile.update',
// turystack:if email_proof
  'backoffice:profile.change_email',
  'backoffice:profile.confirm_email_change',
// turystack:end
// turystack:if phone_proof
  'backoffice:profile.change_phone',
  'backoffice:profile.confirm_phone_change',
// turystack:end
// turystack:if sign_in_password
  'backoffice:profile.change_password',
// turystack:end
  'backoffice:profile.delete_account',
// turystack:if sign_in_social
  'backoffice:profile.unlink_social_identity',
// turystack:end
// turystack:if email_verification
  'backoffice:profile.verify_email',
  'backoffice:profile.confirm_email',
// turystack:end
  'backoffice:session.read',
  'backoffice:session.revoke',
  'backoffice:session.revoke_others',
// turystack:if notice_in_app
  'backoffice:notification.read',
  'backoffice:notification.mark_read',
  'backoffice:notification.mark_unread',
  'backoffice:notification.mark_all_read',
// turystack:end
// turystack:if notice_preference
  'backoffice:notification_preference.read',
  'backoffice:notification_preference.update',
// turystack:end
  'backoffice:organization.read',
// turystack:if company_invite_only
  'backoffice:organization.create',
  'backoffice:organization_invitation.create',
  'backoffice:organization_invitation.resend',
  'backoffice:organization_invitation.revoke',
// turystack:end
  'backoffice:organization.suspend',
  'backoffice:organization.reinstate',
  'backoffice:member.read',
  'backoffice:member.invite',
  'backoffice:invitation.resend',
  'backoffice:invitation.revoke',
  'backoffice:member.remove',
  'backoffice:member.change_role',
  'backoffice:user.read',
  'backoffice:role.read',
  'backoffice:role.create',
  'backoffice:role.update',
  'backoffice:role.delete',
// turystack:if audit
  'backoffice:audit.read',
// turystack:end
  // turystack:audience-permission-keys
] as const

export const PERMISSION_GROUPS = [
  'profile',
  'organization',
// turystack:if workspaces
  'workspace',
// turystack:end
  'member',
  'role',
  'user',
// turystack:if audit
  'audit',
// turystack:end
] as const

export const PERMISSION = {
  backoffice: {
// turystack:if audit
    audit: {
      read: 'backoffice:audit.read',
    },
// turystack:end
    invitation: {
      resend: 'backoffice:invitation.resend',
      revoke: 'backoffice:invitation.revoke',
    },
    member: {
      change_role: 'backoffice:member.change_role',
      invite: 'backoffice:member.invite',
      read: 'backoffice:member.read',
      remove: 'backoffice:member.remove',
    },
// turystack:if notice_in_app
    notification: {
      mark_all_read: 'backoffice:notification.mark_all_read',
      mark_read: 'backoffice:notification.mark_read',
      mark_unread: 'backoffice:notification.mark_unread',
      read: 'backoffice:notification.read',
    },
// turystack:end
// turystack:if notice_preference
    notification_preference: {
      read: 'backoffice:notification_preference.read',
      update: 'backoffice:notification_preference.update',
    },
// turystack:end
    organization: {
// turystack:if company_invite_only
      create: 'backoffice:organization.create',
// turystack:end
      read: 'backoffice:organization.read',
      reinstate: 'backoffice:organization.reinstate',
      suspend: 'backoffice:organization.suspend',
    },
// turystack:if company_invite_only
    organization_invitation: {
      create: 'backoffice:organization_invitation.create',
      resend: 'backoffice:organization_invitation.resend',
      revoke: 'backoffice:organization_invitation.revoke',
    },
// turystack:end
    profile: {
// turystack:if email_proof
      change_email: 'backoffice:profile.change_email',
// turystack:end
// turystack:if phone_proof
      change_phone: 'backoffice:profile.change_phone',
// turystack:end
// turystack:if sign_in_password
      change_password: 'backoffice:profile.change_password',
// turystack:end
// turystack:if email_verification
      confirm_email: 'backoffice:profile.confirm_email',
// turystack:end
// turystack:if email_proof
      confirm_email_change: 'backoffice:profile.confirm_email_change',
// turystack:end
// turystack:if phone_proof
      confirm_phone_change: 'backoffice:profile.confirm_phone_change',
// turystack:end
      delete_account: 'backoffice:profile.delete_account',
      read: 'backoffice:profile.read',
// turystack:if sign_in_social
      unlink_social_identity: 'backoffice:profile.unlink_social_identity',
// turystack:end
      update: 'backoffice:profile.update',
// turystack:if email_verification
      verify_email: 'backoffice:profile.verify_email',
// turystack:end
    },
    role: {
      create: 'backoffice:role.create',
      delete: 'backoffice:role.delete',
      read: 'backoffice:role.read',
      update: 'backoffice:role.update',
    },
    session: {
      read: 'backoffice:session.read',
      revoke: 'backoffice:session.revoke',
      revoke_others: 'backoffice:session.revoke_others',
    },
    user: {
      read: 'backoffice:user.read',
    },
  },
  console: {
// turystack:if audit
    audit: {
      read: 'console:audit.read',
    },
// turystack:end
    invitation: {
      resend: 'console:invitation.resend',
      revoke: 'console:invitation.revoke',
    },
    member: {
      change_role: 'console:member.change_role',
      invite: 'console:member.invite',
      read: 'console:member.read',
      remove: 'console:member.remove',
    },
// turystack:if notice_in_app
    notification: {
      mark_all_read: 'console:notification.mark_all_read',
      mark_read: 'console:notification.mark_read',
      mark_unread: 'console:notification.mark_unread',
      read: 'console:notification.read',
    },
// turystack:end
// turystack:if notice_preference
    notification_preference: {
      read: 'console:notification_preference.read',
      update: 'console:notification_preference.update',
    },
// turystack:end
    organization: {
// turystack:if open_sign_up
      create: 'console:organization.create',
// turystack:end
      delete: 'console:organization.delete',
      list: 'console:organization.list',
      read: 'console:organization.read',
      update: 'console:organization.update',
    },
    profile: {
// turystack:if email_proof
      change_email: 'console:profile.change_email',
// turystack:end
// turystack:if phone_proof
      change_phone: 'console:profile.change_phone',
// turystack:end
// turystack:if sign_in_password
      change_password: 'console:profile.change_password',
// turystack:end
// turystack:if email_verification
      confirm_email: 'console:profile.confirm_email',
// turystack:end
// turystack:if email_proof
      confirm_email_change: 'console:profile.confirm_email_change',
// turystack:end
// turystack:if phone_proof
      confirm_phone_change: 'console:profile.confirm_phone_change',
// turystack:end
      delete_account: 'console:profile.delete_account',
      read: 'console:profile.read',
// turystack:if sign_in_social
      unlink_social_identity: 'console:profile.unlink_social_identity',
// turystack:end
      update: 'console:profile.update',
// turystack:if email_verification
      verify_email: 'console:profile.verify_email',
// turystack:end
    },
    role: {
      create: 'console:role.create',
      delete: 'console:role.delete',
      read: 'console:role.read',
      update: 'console:role.update',
    },
    session: {
      read: 'console:session.read',
      revoke: 'console:session.revoke',
      revoke_others: 'console:session.revoke_others',
      switch: 'console:session.switch',
// turystack:if workspaces
      switch_workspace: 'console:session.switch_workspace',
// turystack:end
    },
// turystack:if workspaces
    workspace: {
      create: 'console:workspace.create',
      delete: 'console:workspace.delete',
      read: 'console:workspace.read',
      update: 'console:workspace.update',
    },
// turystack:end
  },
  // turystack:audience-permissions
} as const

// AccessModule refuses to boot on a route outside these; `add audience` writes the next one here. `access` is never a key of the catalogue: a role gives it by its kind.
export const AUDIENCE_ACCESS = {
  auth: {
    public: true,
  },
  backoffice: {
    access: 'backoffice:app.access',
    clients: [
      'backoffice',
    ],
    operator: true,
    permissions: 'backoffice',
  },
  console: {
    access: 'console:app.access',
    clients: [
      'console',
    ],
    permissions: 'console',
  },
  test: {
    public: true,
  },
  // turystack:audience-access
} as const satisfies Record<string, AudienceAccess>

export const PERMISSIONS: PermissionEntry[] = [
  {
    audience: 'console',
    description: 'Read your own profile.',
    group: 'profile',
    key: PERMISSION.console.profile.read,
    title: 'View profile',
  },
  {
    audience: 'console',
    description: 'Change your own profile.',
    group: 'profile',
    key: PERMISSION.console.profile.update,
    title: 'Edit profile',
  },
// turystack:if email_proof
  {
    audience: 'console',
    description: 'Move your own account to another e-mail, proved by a code.',
    group: 'profile',
    key: PERMISSION.console.profile.change_email,
    title: 'Change e-mail',
  },
  {
    audience: 'console',
    description:
      'Move your own account to the new e-mail, with the code sent to it.',
    group: 'profile',
    key: PERMISSION.console.profile.confirm_email_change,
    title: 'Confirm the new e-mail',
  },
// turystack:end
// turystack:if phone_proof
  {
    audience: 'console',
    description: 'Move your own account to another phone, proved by a code.',
    group: 'profile',
    key: PERMISSION.console.profile.change_phone,
    title: 'Change phone',
  },
  {
    audience: 'console',
    description:
      'Move your own account to the new phone, with the code sent to it.',
    group: 'profile',
    key: PERMISSION.console.profile.confirm_phone_change,
    title: 'Confirm the new phone',
  },
// turystack:end
// turystack:if sign_in_password
  {
    audience: 'console',
    description: 'Set a new password for your own account.',
    group: 'profile',
    key: PERMISSION.console.profile.change_password,
    title: 'Change password',
  },
// turystack:end
  {
    audience: 'console',
    description: 'Delete your own account for good.',
    group: 'profile',
    key: PERMISSION.console.profile.delete_account,
    title: 'Delete account',
  },
// turystack:if sign_in_social
  {
    audience: 'console',
    description: 'Unlink a provider that signs your own account in.',
    group: 'profile',
    key: PERMISSION.console.profile.unlink_social_identity,
    title: 'Unlink a provider sign-in',
  },
// turystack:end
// turystack:if email_verification
  {
    audience: 'console',
    description: 'Prove your own e-mail with a code.',
    group: 'profile',
    key: PERMISSION.console.profile.verify_email,
    title: 'Verify e-mail',
  },
  {
    audience: 'console',
    description: 'Confirm your own e-mail with the code sent to it.',
    group: 'profile',
    key: PERMISSION.console.profile.confirm_email,
    title: 'Confirm e-mail',
  },
// turystack:end
  {
    audience: 'console',
    description: 'Read where your own account is signed in.',
    group: 'profile',
    key: PERMISSION.console.session.read,
    title: 'View sessions',
  },
  {
    audience: 'console',
    description: 'Act for another organization of yours.',
    group: 'profile',
    key: PERMISSION.console.session.switch,
    title: 'Switch organization',
  },
// turystack:if workspaces
  {
    audience: 'console',
    description:
      'Act in another workspace of this organization, or across all of it.',
    group: 'profile',
    key: PERMISSION.console.session.switch_workspace,
    title: 'Switch workspace',
  },
// turystack:end
  {
    audience: 'console',
    description: 'Sign one of your own devices out.',
    group: 'profile',
    key: PERMISSION.console.session.revoke,
    title: 'Sign a device out',
  },
  {
    audience: 'console',
    description: 'Sign every other device of yours out.',
    group: 'profile',
    key: PERMISSION.console.session.revoke_others,
    title: 'Sign other devices out',
  },
// turystack:if notice_in_app
  {
    audience: 'console',
    description: 'Read your own notifications.',
    group: 'profile',
    key: PERMISSION.console.notification.read,
    title: 'View notifications',
  },
  {
    audience: 'console',
    description: 'Mark one of your notifications read.',
    group: 'profile',
    key: PERMISSION.console.notification.mark_read,
    title: 'Mark a notification read',
  },
  {
    audience: 'console',
    description: 'Mark one of your notifications unread again.',
    group: 'profile',
    key: PERMISSION.console.notification.mark_unread,
    title: 'Mark a notification unread',
  },
  {
    audience: 'console',
    description: 'Mark all of your notifications read.',
    group: 'profile',
    key: PERMISSION.console.notification.mark_all_read,
    title: 'Mark every notification read',
  },
// turystack:end
// turystack:if notice_preference
  {
    audience: 'console',
    description: 'Read which notices reach you, and where.',
    group: 'profile',
    key: PERMISSION.console.notification_preference.read,
    title: 'View notification preferences',
  },
  {
    audience: 'console',
    description: 'Choose which notices reach you, and where.',
    group: 'profile',
    key: PERMISSION.console.notification_preference.update,
    title: 'Change notification preferences',
  },
// turystack:end
  {
    audience: 'console',
    description: 'List the organizations your own account belongs to.',
    group: 'organization',
    key: PERMISSION.console.organization.list,
    title: 'List organizations',
  },
// turystack:if open_sign_up
  {
    audience: 'console',
    description: 'Found another organization, owned by you.',
    group: 'organization',
    key: PERMISSION.console.organization.create,
    title: 'Create organizations',
  },
// turystack:end
  {
    audience: 'console',
    description: 'Read the organization and its settings.',
    group: 'organization',
    key: PERMISSION.console.organization.read,
    title: 'View organization',
  },
  {
    audience: 'console',
    description: 'Change the organization and its settings.',
    group: 'organization',
    key: PERMISSION.console.organization.update,
    title: 'Edit organization',
  },
// turystack:if workspaces
  {
    audience: 'console',
    description: 'Delete the organization, with its workspaces and members.',
    group: 'organization',
    key: PERMISSION.console.organization.delete,
    title: 'Delete organization',
  },
  {
    audience: 'console',
    description: 'Create a workspace inside the organization.',
    group: 'workspace',
    key: PERMISSION.console.workspace.create,
    title: 'Create workspaces',
  },
  {
    audience: 'console',
    description: 'Read the workspaces of the organization.',
    group: 'workspace',
    key: PERMISSION.console.workspace.read,
    title: 'View workspaces',
  },
  {
    audience: 'console',
    description: 'Rename a workspace of the organization.',
    group: 'workspace',
    key: PERMISSION.console.workspace.update,
    title: 'Rename workspaces',
  },
  {
    audience: 'console',
    description: 'Delete a workspace of the organization.',
    group: 'workspace',
    key: PERMISSION.console.workspace.delete,
    title: 'Delete workspaces',
  },
// turystack:else
  {
    audience: 'console',
    description: 'Delete the organization, with its members.',
    group: 'organization',
    key: PERMISSION.console.organization.delete,
    title: 'Delete organization',
  },
// turystack:end
  {
    audience: 'console',
    description: 'Read the members of the organization.',
    group: 'member',
    key: PERMISSION.console.member.read,
    title: 'View members',
  },
  {
    audience: 'console',
    description: 'Invite a person to the organization.',
    group: 'member',
    key: PERMISSION.console.member.invite,
    title: 'Invite people',
  },
  {
    audience: 'console',
    description: 'Send an invitation again, with a new link.',
    group: 'member',
    key: PERMISSION.console.invitation.resend,
    title: 'Resend invitations',
  },
  {
    audience: 'console',
    description: 'Withdraw a pending invitation.',
    group: 'member',
    key: PERMISSION.console.invitation.revoke,
    title: 'Revoke invitations',
  },
  {
    audience: 'console',
    description: 'Withdraw a person from the organization.',
    group: 'member',
    key: PERMISSION.console.member.remove,
    title: 'Remove members',
  },
  {
    audience: 'console',
    description: 'Change the role a member holds.',
    group: 'member',
    key: PERMISSION.console.member.change_role,
    title: 'Change member roles',
  },
  {
    audience: 'console',
    description: 'Read the roles of the organization.',
    group: 'role',
    key: PERMISSION.console.role.read,
    title: 'View roles',
  },
  {
    audience: 'console',
    description: 'Create a role of the organization.',
    group: 'role',
    key: PERMISSION.console.role.create,
    title: 'Create roles',
  },
  {
    audience: 'console',
    description: 'Change the name and the permissions of a role.',
    group: 'role',
    key: PERMISSION.console.role.update,
    title: 'Edit roles',
  },
  {
    audience: 'console',
    description: 'Delete a role of the organization.',
    group: 'role',
    key: PERMISSION.console.role.delete,
    title: 'Delete roles',
  },
// turystack:if audit
  {
    audience: 'console',
    description: 'Read what was done in the organization, and by whom.',
    group: 'audit',
    key: PERMISSION.console.audit.read,
    title: 'View history',
  },
// turystack:end
  {
    audience: 'backoffice',
    description: 'Read your own profile.',
    group: 'profile',
    key: PERMISSION.backoffice.profile.read,
    title: 'View profile',
  },
  {
    audience: 'backoffice',
    description: 'Change your own profile.',
    group: 'profile',
    key: PERMISSION.backoffice.profile.update,
    title: 'Edit profile',
  },
// turystack:if email_proof
  {
    audience: 'backoffice',
    description: 'Move your own account to another e-mail, proved by a code.',
    group: 'profile',
    key: PERMISSION.backoffice.profile.change_email,
    title: 'Change e-mail',
  },
  {
    audience: 'backoffice',
    description:
      'Move your own account to the new e-mail, with the code sent to it.',
    group: 'profile',
    key: PERMISSION.backoffice.profile.confirm_email_change,
    title: 'Confirm the new e-mail',
  },
// turystack:end
// turystack:if phone_proof
  {
    audience: 'backoffice',
    description: 'Move your own account to another phone, proved by a code.',
    group: 'profile',
    key: PERMISSION.backoffice.profile.change_phone,
    title: 'Change phone',
  },
  {
    audience: 'backoffice',
    description:
      'Move your own account to the new phone, with the code sent to it.',
    group: 'profile',
    key: PERMISSION.backoffice.profile.confirm_phone_change,
    title: 'Confirm the new phone',
  },
// turystack:end
// turystack:if sign_in_password
  {
    audience: 'backoffice',
    description: 'Set a new password for your own account.',
    group: 'profile',
    key: PERMISSION.backoffice.profile.change_password,
    title: 'Change password',
  },
// turystack:end
  {
    audience: 'backoffice',
    description: 'Delete your own account for good.',
    group: 'profile',
    key: PERMISSION.backoffice.profile.delete_account,
    title: 'Delete account',
  },
// turystack:if sign_in_social
  {
    audience: 'backoffice',
    description: 'Unlink a provider that signs your own account in.',
    group: 'profile',
    key: PERMISSION.backoffice.profile.unlink_social_identity,
    title: 'Unlink a provider sign-in',
  },
// turystack:end
// turystack:if email_verification
  {
    audience: 'backoffice',
    description: 'Prove your own e-mail with a code.',
    group: 'profile',
    key: PERMISSION.backoffice.profile.verify_email,
    title: 'Verify e-mail',
  },
  {
    audience: 'backoffice',
    description: 'Confirm your own e-mail with the code sent to it.',
    group: 'profile',
    key: PERMISSION.backoffice.profile.confirm_email,
    title: 'Confirm e-mail',
  },
// turystack:end
  {
    audience: 'backoffice',
    description: 'Read where your own account is signed in.',
    group: 'profile',
    key: PERMISSION.backoffice.session.read,
    title: 'View sessions',
  },
  {
    audience: 'backoffice',
    description: 'Sign one of your own devices out.',
    group: 'profile',
    key: PERMISSION.backoffice.session.revoke,
    title: 'Sign a device out',
  },
  {
    audience: 'backoffice',
    description: 'Sign every other device of yours out.',
    group: 'profile',
    key: PERMISSION.backoffice.session.revoke_others,
    title: 'Sign other devices out',
  },
// turystack:if notice_in_app
  {
    audience: 'backoffice',
    description: 'Read your own notifications.',
    group: 'profile',
    key: PERMISSION.backoffice.notification.read,
    title: 'View notifications',
  },
  {
    audience: 'backoffice',
    description: 'Mark one of your notifications read.',
    group: 'profile',
    key: PERMISSION.backoffice.notification.mark_read,
    title: 'Mark a notification read',
  },
  {
    audience: 'backoffice',
    description: 'Mark one of your notifications unread again.',
    group: 'profile',
    key: PERMISSION.backoffice.notification.mark_unread,
    title: 'Mark a notification unread',
  },
  {
    audience: 'backoffice',
    description: 'Mark all of your notifications read.',
    group: 'profile',
    key: PERMISSION.backoffice.notification.mark_all_read,
    title: 'Mark every notification read',
  },
// turystack:end
// turystack:if notice_preference
  {
    audience: 'backoffice',
    description: 'Read which notices reach you, and where.',
    group: 'profile',
    key: PERMISSION.backoffice.notification_preference.read,
    title: 'View notification preferences',
  },
  {
    audience: 'backoffice',
    description: 'Choose which notices reach you, and where.',
    group: 'profile',
    key: PERMISSION.backoffice.notification_preference.update,
    title: 'Change notification preferences',
  },
// turystack:end
  {
    audience: 'backoffice',
    description: 'Read every organization on the platform.',
    group: 'organization',
    key: PERMISSION.backoffice.organization.read,
    title: 'View organizations',
  },
// turystack:if company_invite_only
  {
    audience: 'backoffice',
    description: 'Create an organization and invite its first owner.',
    group: 'organization',
    key: PERMISSION.backoffice.organization.create,
    title: 'Create organizations',
  },
  {
    audience: 'backoffice',
    description: 'Invite the first owner of an organization nobody joined.',
    group: 'organization',
    key: PERMISSION.backoffice.organization_invitation.create,
    title: 'Invite the first owner',
  },
  {
    audience: 'backoffice',
    description:
      'Send an invitation of an organization again, with a new link.',
    group: 'organization',
    key: PERMISSION.backoffice.organization_invitation.resend,
    title: 'Resend an organization’s invitations',
  },
  {
    audience: 'backoffice',
    description: 'Withdraw a pending invitation of an organization.',
    group: 'organization',
    key: PERMISSION.backoffice.organization_invitation.revoke,
    title: 'Revoke an organization’s invitations',
  },
// turystack:end
  {
    audience: 'backoffice',
    description: 'Close an organization to everyone in it.',
    group: 'organization',
    key: PERMISSION.backoffice.organization.suspend,
    title: 'Suspend organizations',
  },
  {
    audience: 'backoffice',
    description: 'Open a suspended organization again.',
    group: 'organization',
    key: PERMISSION.backoffice.organization.reinstate,
    title: 'Reinstate organizations',
  },
  {
    audience: 'backoffice',
    description: 'Read the members of the team.',
    group: 'member',
    key: PERMISSION.backoffice.member.read,
    title: 'View members',
  },
  {
    audience: 'backoffice',
    description: 'Invite a person to the team.',
    group: 'member',
    key: PERMISSION.backoffice.member.invite,
    title: 'Invite people',
  },
  {
    audience: 'backoffice',
    description: 'Send an invitation again, with a new link.',
    group: 'member',
    key: PERMISSION.backoffice.invitation.resend,
    title: 'Resend invitations',
  },
  {
    audience: 'backoffice',
    description: 'Withdraw a pending invitation.',
    group: 'member',
    key: PERMISSION.backoffice.invitation.revoke,
    title: 'Revoke invitations',
  },
  {
    audience: 'backoffice',
    description: 'Withdraw a person from the team.',
    group: 'member',
    key: PERMISSION.backoffice.member.remove,
    title: 'Remove members',
  },
  {
    audience: 'backoffice',
    description: 'Change the role a member holds.',
    group: 'member',
    key: PERMISSION.backoffice.member.change_role,
    title: 'Change member roles',
  },
  {
    audience: 'backoffice',
    description: 'Read every person on the platform.',
    group: 'user',
    key: PERMISSION.backoffice.user.read,
    title: 'View people',
  },
  {
    audience: 'backoffice',
    description: 'Read the roles of the team and of the customers.',
    group: 'role',
    key: PERMISSION.backoffice.role.read,
    title: 'View roles',
  },
  {
    audience: 'backoffice',
    description: 'Create a role for the team or for the customers.',
    group: 'role',
    key: PERMISSION.backoffice.role.create,
    title: 'Create roles',
  },
  {
    audience: 'backoffice',
    description: 'Change the name and the permissions of a role.',
    group: 'role',
    key: PERMISSION.backoffice.role.update,
    title: 'Edit roles',
  },
  {
    audience: 'backoffice',
    description: 'Delete a role that nobody holds.',
    group: 'role',
    key: PERMISSION.backoffice.role.delete,
    title: 'Delete roles',
  },
// turystack:if audit
  {
    audience: 'backoffice',
    description: 'Read what was done across the platform, and by whom.',
    group: 'audit',
    key: PERMISSION.backoffice.audit.read,
    title: 'View history',
  },
// turystack:end
  // turystack:audience-permission-seeds
]

// turystack:if notice_preference
// turystack:if company_invite_only
const OWN_ACCOUNT_KEY =
  /^[a-z-]+:(?:(?:notification|notification_preference|profile|session)\.[a-z_]+|organization\.list)$/u
// turystack:else
const OWN_ACCOUNT_KEY =
  /^[a-z-]+:(?:(?:notification|notification_preference|profile|session)\.[a-z_]+|organization\.(?:create|list))$/u
// turystack:end
// turystack:else
// turystack:if company_invite_only
const OWN_ACCOUNT_KEY =
  /^[a-z-]+:(?:(?:profile|session)\.[a-z_]+|organization\.list)$/u
// turystack:else
const OWN_ACCOUNT_KEY =
  /^[a-z-]+:(?:(?:profile|session)\.[a-z_]+|organization\.(?:create|list))$/u
// turystack:end
// turystack:end

// What every role gives, so nobody chooses it: the person's own profile, sessions and organizations.
export const ALWAYS_GRANTED_KEYS: ReadonlySet<string> = new Set(
  PERMISSIONS.map(({ key }) => key).filter((key) => OWN_ACCOUNT_KEY.test(key)),
)

// The keys the catalogue declares, and so the size of its one page: it grows with them.
export const PERMISSION_CATALOGUE_SIZE = PERMISSION_KEYS.length
