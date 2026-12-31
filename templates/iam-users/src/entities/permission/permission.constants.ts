import type {
  AudienceAccess,
  PermissionEntry,
} from '@/entities/permission/permission.types.js'

// Every permission key the product ships, `<audience>:<resource>.<action>`.
export const PERMISSION_KEYS = [
  'customer:profile.read',
  'customer:profile.update',
// turystack:if email_proof
  'customer:profile.change_email',
  'customer:profile.confirm_email_change',
// turystack:end
// turystack:if phone_proof
  'customer:profile.change_phone',
  'customer:profile.confirm_phone_change',
// turystack:end
// turystack:if sign_in_password
  'customer:profile.change_password',
// turystack:end
  'customer:profile.delete_account',
// turystack:if sign_in_social
  'customer:profile.unlink_social_identity',
// turystack:end
// turystack:if email_verification
  'customer:profile.verify_email',
  'customer:profile.confirm_email',
// turystack:end
  'customer:session.read',
  'customer:session.revoke',
  'customer:session.revoke_others',
// turystack:if notice_in_app
  'customer:notification.read',
  'customer:notification.mark_read',
  'customer:notification.mark_unread',
  'customer:notification.mark_all_read',
// turystack:end
// turystack:if notice_preference
  'customer:notification_preference.read',
  'customer:notification_preference.update',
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
  'backoffice:member.read',
  'backoffice:member.invite',
  'backoffice:invitation.resend',
  'backoffice:invitation.revoke',
  'backoffice:member.remove',
  'backoffice:member.change_role',
  'backoffice:user.read',
// turystack:if customer_by_team
  'backoffice:user.create',
// turystack:end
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
// turystack:if customer_by_team
      create: 'backoffice:user.create',
// turystack:end
      read: 'backoffice:user.read',
    },
  },
  customer: {
// turystack:if notice_in_app
    notification: {
      mark_all_read: 'customer:notification.mark_all_read',
      mark_read: 'customer:notification.mark_read',
      mark_unread: 'customer:notification.mark_unread',
      read: 'customer:notification.read',
    },
// turystack:end
// turystack:if notice_preference
    notification_preference: {
      read: 'customer:notification_preference.read',
      update: 'customer:notification_preference.update',
    },
// turystack:end
    profile: {
// turystack:if email_proof
      change_email: 'customer:profile.change_email',
// turystack:end
// turystack:if phone_proof
      change_phone: 'customer:profile.change_phone',
// turystack:end
// turystack:if sign_in_password
      change_password: 'customer:profile.change_password',
// turystack:end
// turystack:if email_verification
      confirm_email: 'customer:profile.confirm_email',
// turystack:end
// turystack:if email_proof
      confirm_email_change: 'customer:profile.confirm_email_change',
// turystack:end
// turystack:if phone_proof
      confirm_phone_change: 'customer:profile.confirm_phone_change',
// turystack:end
      delete_account: 'customer:profile.delete_account',
      read: 'customer:profile.read',
// turystack:if sign_in_social
      unlink_social_identity: 'customer:profile.unlink_social_identity',
// turystack:end
      update: 'customer:profile.update',
// turystack:if email_verification
      verify_email: 'customer:profile.verify_email',
// turystack:end
    },
    session: {
      read: 'customer:session.read',
      revoke: 'customer:session.revoke',
      revoke_others: 'customer:session.revoke_others',
    },
  },
  // turystack:audience-permissions
} as const

// AccessModule refuses to boot on a route outside these; `add audience` writes the next one here. `access` is never a key of the catalogue: a role gives it by its audience.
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
  customer: {
    access: 'customer:app.access',
    clients: [
      'customer',
    ],
    permissions: 'customer',
  },
  test: {
    public: true,
  },
  // turystack:audience-access
} as const satisfies Record<string, AudienceAccess>

export const PERMISSIONS: PermissionEntry[] = [
  {
    audience: 'customer',
    description: 'Read your own profile.',
    group: 'profile',
    key: PERMISSION.customer.profile.read,
    title: 'View profile',
  },
  {
    audience: 'customer',
    description: 'Change your own profile.',
    group: 'profile',
    key: PERMISSION.customer.profile.update,
    title: 'Edit profile',
  },
// turystack:if email_proof
  {
    audience: 'customer',
    description: 'Move your own account to another e-mail, proved by a code.',
    group: 'profile',
    key: PERMISSION.customer.profile.change_email,
    title: 'Change e-mail',
  },
  {
    audience: 'customer',
    description:
      'Move your own account to the new e-mail, with the code sent to it.',
    group: 'profile',
    key: PERMISSION.customer.profile.confirm_email_change,
    title: 'Confirm the new e-mail',
  },
// turystack:end
// turystack:if phone_proof
  {
    audience: 'customer',
    description: 'Move your own account to another phone, proved by a code.',
    group: 'profile',
    key: PERMISSION.customer.profile.change_phone,
    title: 'Change phone',
  },
  {
    audience: 'customer',
    description:
      'Move your own account to the new phone, with the code sent to it.',
    group: 'profile',
    key: PERMISSION.customer.profile.confirm_phone_change,
    title: 'Confirm the new phone',
  },
// turystack:end
// turystack:if sign_in_password
  {
    audience: 'customer',
    description: 'Set a new password for your own account.',
    group: 'profile',
    key: PERMISSION.customer.profile.change_password,
    title: 'Change password',
  },
// turystack:end
  {
    audience: 'customer',
    description: 'Delete your own account for good.',
    group: 'profile',
    key: PERMISSION.customer.profile.delete_account,
    title: 'Delete account',
  },
// turystack:if sign_in_social
  {
    audience: 'customer',
    description: 'Unlink a provider that signs your own account in.',
    group: 'profile',
    key: PERMISSION.customer.profile.unlink_social_identity,
    title: 'Unlink a provider sign-in',
  },
// turystack:end
// turystack:if email_verification
  {
    audience: 'customer',
    description: 'Prove your own e-mail with a code.',
    group: 'profile',
    key: PERMISSION.customer.profile.verify_email,
    title: 'Verify e-mail',
  },
  {
    audience: 'customer',
    description: 'Confirm your own e-mail with the code sent to it.',
    group: 'profile',
    key: PERMISSION.customer.profile.confirm_email,
    title: 'Confirm e-mail',
  },
// turystack:end
  {
    audience: 'customer',
    description: 'Read where your own account is signed in.',
    group: 'profile',
    key: PERMISSION.customer.session.read,
    title: 'View sessions',
  },
  {
    audience: 'customer',
    description: 'Sign one of your own devices out.',
    group: 'profile',
    key: PERMISSION.customer.session.revoke,
    title: 'Sign a device out',
  },
  {
    audience: 'customer',
    description: 'Sign every other device of yours out.',
    group: 'profile',
    key: PERMISSION.customer.session.revoke_others,
    title: 'Sign other devices out',
  },
// turystack:if notice_in_app
  {
    audience: 'customer',
    description: 'Read your own notifications.',
    group: 'profile',
    key: PERMISSION.customer.notification.read,
    title: 'View notifications',
  },
  {
    audience: 'customer',
    description: 'Mark one of your notifications read.',
    group: 'profile',
    key: PERMISSION.customer.notification.mark_read,
    title: 'Mark a notification read',
  },
  {
    audience: 'customer',
    description: 'Mark one of your notifications unread again.',
    group: 'profile',
    key: PERMISSION.customer.notification.mark_unread,
    title: 'Mark a notification unread',
  },
  {
    audience: 'customer',
    description: 'Mark all of your notifications read.',
    group: 'profile',
    key: PERMISSION.customer.notification.mark_all_read,
    title: 'Mark every notification read',
  },
// turystack:end
// turystack:if notice_preference
  {
    audience: 'customer',
    description: 'Read which notices reach you, and where.',
    group: 'profile',
    key: PERMISSION.customer.notification_preference.read,
    title: 'View notification preferences',
  },
  {
    audience: 'customer',
    description: 'Choose which notices reach you, and where.',
    group: 'profile',
    key: PERMISSION.customer.notification_preference.update,
    title: 'Change notification preferences',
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
// turystack:if customer_by_team
  {
    audience: 'backoffice',
    description: 'Open an account for a customer.',
    group: 'user',
    key: PERMISSION.backoffice.user.create,
    title: 'Register customers',
  },
// turystack:end
  {
    audience: 'backoffice',
    description: 'Read the roles of the team and of the customers.',
    group: 'role',
    key: PERMISSION.backoffice.role.read,
    title: 'View roles',
  },
  {
    audience: 'backoffice',
    description: 'Create a role for the team.',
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
const OWN_ACCOUNT_KEY =
  /^[a-z-]+:(?:notification|notification_preference|profile|session)\.[a-z_]+$/u
// turystack:else
const OWN_ACCOUNT_KEY =
  /^[a-z-]+:(?:profile|session)\.[a-z_]+$/u
// turystack:end

// What every role gives, so nobody chooses it: the person's own profile and sessions.
export const ALWAYS_GRANTED_KEYS: ReadonlySet<string> = new Set(
  PERMISSIONS.map(({ key }) => key).filter((key) => OWN_ACCOUNT_KEY.test(key)),
)

// The keys the catalogue declares, and so the size of its one page: it grows with them.
export const PERMISSION_CATALOGUE_SIZE = PERMISSION_KEYS.length
