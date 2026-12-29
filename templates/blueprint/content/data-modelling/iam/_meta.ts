import type { MetaRecord } from 'nextra'

const meta: MetaRecord = {
  user: 'User',
  // turystack:if sign_in_social
  user_social_identity: 'User social identity',
  // turystack:end
  otp: 'Otp',
  session: 'Session',
  // turystack:if company
  organization: 'Organization',
  // turystack:end
  // turystack:if workspaces
  workspace: 'Workspace',
  // turystack:end
  // turystack:if company
  membership: 'Membership',
  // turystack:end
  // turystack:if !company
  user_role: 'User role',
  // turystack:end
  invitation: 'Invitation',
  role: 'Role',
  permission: 'Permission',
  role_permission: 'Role permission',
  // turystack:entities — `pnpm docs:new-entity` insere cada tabela acima desta linha.
}

export default meta
