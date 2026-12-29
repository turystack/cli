import {
  defineDatabaseTables,
  type InferDatabaseTables,
} from '@turystack/nestjs-database'

import { databaseSchema } from '__SCOPE__/database'

import {
  iamInvitationReaders,
  iamMembershipReaders,
  iamOrganizationReaders,
  iamOtpReaders,
  iamPermissionReaders,
  iamRoleReaders,
  iamSessionReaders,
  iamUserReaders,
// turystack:if sign_in_social
  iamUserSocialIdentityReaders,
// turystack:end
// turystack:if workspaces
  iamWorkspaceReaders,
// turystack:end
} from '@/database.readers.js'
import { Invitation } from '@/entities/invitation/invitation.entity.js'
import { Membership } from '@/entities/membership/membership.entity.js'
import { Organization } from '@/entities/organization/organization.entity.js'
import { Otp } from '@/entities/otp/otp.entity.js'
import { Permission } from '@/entities/permission/permission.entity.js'
import { Role } from '@/entities/role/role.entity.js'
import { Session } from '@/entities/session/session.entity.js'
// turystack:if sign_in_social
import { UserSocialIdentity } from '@/entities/user-social-identity/user-social-identity.entity.js'
// turystack:end
import { User } from '@/entities/user/user.entity.js'
// turystack:if workspaces
import { Workspace } from '@/entities/workspace/workspace.entity.js'
// turystack:end

/**
 * The tables this domain owns, the entity each hydrates into and which soft
 * delete. `iam_role_permission` registers nothing: a pivot with no rule, it comes
 * back as its row.
 */
export const iamTables = defineDatabaseTables(databaseSchema, {
  iam_invitation: {
    entity: Invitation,
    readers: iamInvitationReaders,
    softDelete: 'deleted_at',
  },
  iam_membership: {
    entity: Membership,
    readers: iamMembershipReaders,
    softDelete: 'deleted_at',
  },
  iam_organization: {
    entity: Organization,
    readers: iamOrganizationReaders,
    softDelete: 'deleted_at',
  },
  iam_otp: {
    entity: Otp,
    readers: iamOtpReaders,
  },
  iam_permission: {
    entity: Permission,
    readers: iamPermissionReaders,
  },
  iam_role: {
    entity: Role,
// turystack:if content_translation
    i18n: {
      description: {
        context: 'What a role lets the person who holds it do',
      },
      name: {
        context: 'Name of a role people hold in the product, short, as in a menu',
      },
    },
// turystack:end
    readers: iamRoleReaders,
    softDelete: 'deleted_at',
  },
  iam_session: {
    entity: Session,
    readers: iamSessionReaders,
  },
  iam_user: {
    entity: User,
    readers: iamUserReaders,
    softDelete: 'deleted_at',
  },
// turystack:if sign_in_social
  iam_user_social_identity: {
    entity: UserSocialIdentity,
    readers: iamUserSocialIdentityReaders,
  },
// turystack:end
// turystack:if workspaces
  iam_workspace: {
    entity: Workspace,
    readers: iamWorkspaceReaders,
    softDelete: 'deleted_at',
  },
// turystack:end
})

declare module '@turystack/nestjs-database' {
  interface DatabaseTableRegistry
    extends InferDatabaseTables<typeof iamTables> {}
}
