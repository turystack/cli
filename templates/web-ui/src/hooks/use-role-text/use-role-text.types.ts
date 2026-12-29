// turystack:file-if !localized_content
import type { BaseRole } from '@/register.js'
import type { SHIPPED_ROLE_KEYS } from '@/support/shipped-roles/shipped-roles.constants.js'

/** A role the product ships, by its key. */
export type ShippedRoleKey = (typeof SHIPPED_ROLE_KEYS)[number]

/** The least of a role that names it: its key, and the name the API sent. */
export type NamedRole = Pick<BaseRole, 'key' | 'name'>

/** A role with the description the API sent, null when it has none. */
export type DescribedRole = BaseRole
