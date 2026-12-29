import { describe, expect, it } from 'vitest'

import {
  PERMISSION,
  type PermissionKey,
  PERMISSIONS,
} from '@/entities/permission/index.js'
import {
  ADMIN_ROLE_KEY,
// turystack:if company_invite_only
  FOUNDER_PERMISSION_KEYS,
  FOUNDER_ROLE_KEY,
// turystack:end
  MEMBER_ROLE_KEY,
  OPERATOR_ROLE_KEY,
  OWNER_ROLE_KEY,
} from '@/entities/role/index.js'
import { SHIPPED_ROLE_SEEDS } from '@/support/iam.seed.data.js'

const CONSOLE_KEYS = PERMISSIONS.filter(
  (permission) => permission.audience === 'console',
).map((permission) => permission.key)

function keysOf(role: string): readonly PermissionKey[] {
  return (
    SHIPPED_ROLE_SEEDS.find((shipped) => shipped.key === role)?.permissions ??
    []
  )
}

function sorted(keys: readonly PermissionKey[]) {
  return [
    ...keys,
  ].sort()
}

describe('the roles the product ships', () => {
  it('ships one role per key, each with its kind and a description', () => {
    expect(
      SHIPPED_ROLE_SEEDS.map((role) => [
        role.key,
        role.kind,
      ]),
    ).toEqual([
      [
        OWNER_ROLE_KEY,
        'environment',
      ],
      [
        ADMIN_ROLE_KEY,
        'environment',
      ],
      [
        MEMBER_ROLE_KEY,
        'environment',
      ],
      [
        OPERATOR_ROLE_KEY,
        'platform',
      ],
    ])
    expect(SHIPPED_ROLE_SEEDS.every((role) => role.description)).toBe(true)
  })

  it('gives the owner every key of the console', () => {
    expect(sorted(keysOf(OWNER_ROLE_KEY))).toEqual(sorted(CONSOLE_KEYS))
  })

// turystack:if company_invite_only
  it('gives who founds an organization the keys an invitation of the platform is measured by', () => {
    expect(sorted(keysOf(FOUNDER_ROLE_KEY))).toEqual(
      sorted(FOUNDER_PERMISSION_KEYS),
    )
  })

// turystack:end
  it('keeps from the admin only changing and deleting the organization', () => {
    const admin = keysOf(ADMIN_ROLE_KEY)

    expect(sorted(CONSOLE_KEYS.filter((key) => !admin.includes(key)))).toEqual(
      sorted([
        PERMISSION.console.organization.delete,
        PERMISSION.console.organization.update,
      ]),
    )
  })

// turystack:if open_sign_up
  it('lets a member change nothing but their own account, and found an organization of their own', () => {
// turystack:else
  it('lets a member change nothing but their own account', () => {
// turystack:end
    expect(
      sorted(keysOf(MEMBER_ROLE_KEY).filter((key) => !key.endsWith('.read'))),
    ).toEqual(
      sorted([
// turystack:if notice_in_app
        PERMISSION.console.notification.mark_read,
        PERMISSION.console.notification.mark_unread,
        PERMISSION.console.notification.mark_all_read,
// turystack:end
// turystack:if notice_preference
        PERMISSION.console.notification_preference.update,
// turystack:end
// turystack:if open_sign_up
        PERMISSION.console.organization.create,
// turystack:end
        PERMISSION.console.organization.list,
// turystack:if email_proof
        PERMISSION.console.profile.change_email,
        PERMISSION.console.profile.confirm_email_change,
// turystack:end
// turystack:if sign_in_password
        PERMISSION.console.profile.change_password,
// turystack:end
        PERMISSION.console.profile.delete_account,
// turystack:if sign_in_social
        PERMISSION.console.profile.unlink_social_identity,
// turystack:end
// turystack:if phone_proof
        PERMISSION.console.profile.change_phone,
        PERMISSION.console.profile.confirm_phone_change,
// turystack:end
        PERMISSION.console.profile.update,
// turystack:if email_verification
        PERMISSION.console.profile.verify_email,
        PERMISSION.console.profile.confirm_email,
// turystack:end
        PERMISSION.console.session.revoke,
        PERMISSION.console.session.revoke_others,
        PERMISSION.console.session.switch,
// turystack:if workspaces
        PERMISSION.console.session.switch_workspace,
// turystack:end
      ]),
    )
  })

// turystack:if audit
  it('keeps the history from a member', () => {
    expect(keysOf(ADMIN_ROLE_KEY)).toContain(PERMISSION.console.audit.read)
    expect(keysOf(MEMBER_ROLE_KEY)).not.toContain(PERMISSION.console.audit.read)
  })

// turystack:end
  it('gives the operator no key of the console', () => {
    expect(keysOf(OPERATOR_ROLE_KEY)).not.toEqual([])
    expect(
      keysOf(OPERATOR_ROLE_KEY).filter((key) => CONSOLE_KEYS.includes(key)),
    ).toEqual([])
  })
})
