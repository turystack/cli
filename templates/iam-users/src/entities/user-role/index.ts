export { MEMBER_RELATIONS, TEAM_CLIENT } from '@/entities/user-role/user-role.constants.js'
export { UserRole } from '@/entities/user-role/user-role.entity.js'
export { mockUserRole } from '@/entities/user-role/user-role.mock.js'
export {
  userRoleEventDataSchema,
  userRoleSchema,
} from '@/entities/user-role/user-role.schema.js'
export type {
  HeldRole,
  MemberListQuery,
  MemberRelations,
} from '@/entities/user-role/user-role.types.js'
export {
  UserRoleChanged,
  UserRoleCreated,
  UserRoleDeleted,
} from '@/entities/user-role/user-role.event.js'
