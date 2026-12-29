export {
  ADMIN_ROLE_KEY,
// turystack:if company_invite_only
  FOUNDER_PERMISSION_KEYS,
// turystack:end
  FOUNDER_ROLE_KEY,
  MEMBER_ROLE_KEY,
  OPERATOR_ROLE_KEY,
  OWNER_ROLE_KEY,
  PLATFORM_PERMISSION_KEYS,
  ROLE_RELATIONS,
  SHIPPED_ROLE_KEYS,
} from '@/entities/role/role.constants.js'
export { Role } from '@/entities/role/role.entity.js'
export {
// turystack:if content_inputs
  everyLanguage,
// turystack:end
  mockRole,
// turystack:if content_inputs
  mockRoleTexts,
// turystack:end
// turystack:if localized_content
  mockShippedRoleTexts,
// turystack:end
} from '@/entities/role/role.mock.js'
export {
  roleEventDataSchema,
  roleKindSchema,
  roleSchema,
// turystack:if content_inputs
  roleTextsSchema,
// turystack:end
} from '@/entities/role/role.schema.js'
export type {
  RoleGrants,
  RoleKind,
  RoleListQuery,
  RoleRelations,
  RoleScope,
// turystack:if content_inputs
  RoleTexts,
// turystack:end
  ShippedRoleKey,
} from '@/entities/role/role.types.js'
export {
  RoleCreated,
  RoleDeleted,
  RoleUpdated,
} from '@/entities/role/role.event.js'
