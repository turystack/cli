import type { MetaRecord } from 'nextra'

const meta: MetaRecord = {
  index: 'Overview',
  '--entities': {
    title: 'Entities',
    type: 'separator',
  },
  user: 'User',
  // turystack:if sign_in_social
  user_social_identity: 'User social identity',
  // turystack:end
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
  // turystack:entities — `pnpm docs:new-entity` insere cada entity acima desta linha.
  '--flows': {
    title: 'Flows',
    type: 'separator',
  },
  'sign-in': 'Entrar',
  // turystack:if sign_up_form
  'sign-up': 'Cadastro',
  // turystack:end
  // turystack:if sign_in_password
  password: 'Senha',
  // turystack:end
  'account-deletion': 'Excluir a conta',
  'account-notices': 'Avisos da conta',
  'invitation-acceptance': 'Aceite do convite',
  // turystack:flows — `pnpm docs:new-flow` insere cada flow (e o separador Flows) acima desta linha.
}

export default meta
