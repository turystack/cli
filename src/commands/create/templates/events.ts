import { renderBiomeConfig } from '../../../workspace/biome.js'
import type { GeneratedFiles } from '../../../workspace/fs.js'
import type { Features } from '../questions/features.js'
import { holds } from './conditions.js'
import {
  renderManifest,
  renderPackageBuildTsconfig,
  renderPackageTsconfig,
  sortedRecord,
} from './tsconfig.js'
import { WORKERS_APP_NAME } from './workers.js'

// turystack-proof:pattern-data — this file emits a package as source text.

type CatalogueEntry = {
  constant: string
  description: string
  publishedBy: string
  /** The condition that writes it, as a template's mark has it; none, always. */
  when?: string
}

/**
 * Every event the repository is born with: what it announces, and who
 * publishes it after its transaction commits. A domain declares its events
 * beside its entities (`entities/<aggregate>/<aggregate>.event.ts`, the
 * payload its own entity schema) and publishes them; this list is the
 * project's catalogue, what the AsyncAPI document of the blueprint is written
 * from.
 */
const IAM_EVENTS: readonly CatalogueEntry[] = [
  {
    constant: 'InvitationCreated',
    description: 'An invitation to an organization was created.',
    publishedBy: 'CreateInvitationUseCase',
    when: 'company',
  },
  {
    constant: 'InvitationCreated',
    description: 'An invitation to the team was created.',
    publishedBy: 'CreateInvitationUseCase',
    when: '!company',
  },
  {
    constant: 'InvitationRenewed',
    description: 'A pending invitation got a new link and expiry.',
    publishedBy: 'RenewInvitationUseCase',
  },
  {
    constant: 'InvitationRevoked',
    description: 'A pending invitation was revoked.',
    publishedBy: 'RevokeInvitationUseCase',
  },
  {
    constant: 'InvitationVerified',
    description: 'Who opened a copied link proved the contact invited.',
    publishedBy: 'VerifyInvitationUseCase',
    when: 'invite_link',
  },
  {
    constant: 'InvitationClaimed',
    description: 'An invitation was accepted by the person it named.',
    publishedBy: 'ClaimInvitationUseCase',
  },
  {
    constant: 'MembershipCreated',
    description: 'A person joined an organization or a workspace.',
    publishedBy: 'CreateMembershipUseCase',
    when: 'workspaces',
  },
  {
    constant: 'MembershipCreated',
    description: 'A person joined an organization.',
    publishedBy: 'CreateMembershipUseCase',
    when: 'company && !workspaces',
  },
  {
    constant: 'MembershipRoleChanged',
    description: 'A member got another role.',
    publishedBy: 'ChangeMembershipRoleUseCase',
    when: 'company',
  },
  {
    constant: 'MembershipDeleted',
    description: 'A member left an organization or a workspace.',
    publishedBy: 'DeleteMembershipUseCase',
    when: 'workspaces',
  },
  {
    constant: 'MembershipDeleted',
    description: 'A member left an organization.',
    publishedBy: 'DeleteMembershipUseCase',
    when: 'company && !workspaces',
  },
  {
    constant: 'OrganizationCreated',
    description: 'An organization was created.',
    publishedBy: 'CreateOrganizationUseCase',
    when: 'company',
  },
  {
    constant: 'OrganizationUpdated',
    description: 'An organization was renamed or reconfigured.',
    publishedBy: 'UpdateOrganizationUseCase',
    when: 'company',
  },
  {
    constant: 'OrganizationSuspended',
    description: 'An organization was closed to everyone in it.',
    publishedBy: 'SuspendOrganizationUseCase',
    when: 'company',
  },
  {
    constant: 'OrganizationReinstated',
    description: 'A suspended organization was opened again.',
    publishedBy: 'ReinstateOrganizationUseCase',
    when: 'company',
  },
  {
    constant: 'OrganizationDeleted',
    description: 'An organization was deleted.',
    publishedBy: 'DeleteOrganizationUseCase',
    when: 'company',
  },
  {
    constant: 'OtpCreated',
    description: 'A one-time code was issued.',
    publishedBy: 'CreateOtpUseCase',
  },
  {
    constant: 'OtpConsumed',
    description: 'A one-time code was used.',
    publishedBy: 'ConsumeOtpUseCase',
  },
  {
    constant: 'RoleCreated',
    description: 'A role was created.',
    publishedBy: 'CreateRoleUseCase',
  },
  {
    constant: 'RoleUpdated',
    description: 'A role was renamed or got other permissions.',
    publishedBy: 'UpdateRoleUseCase',
  },
  {
    constant: 'RoleDeleted',
    description: 'A role was deleted.',
    publishedBy: 'DeleteRoleUseCase',
  },
  {
    constant: 'SessionCreated',
    description: 'A person signed in on a device.',
    publishedBy: 'CreateSessionUseCase',
  },
  {
    constant: 'SessionRotated',
    description: 'A session got a new refresh token.',
    publishedBy: 'RotateSessionUseCase',
  },
  {
    constant: 'SessionScopeChanged',
    description: 'A session moved to another organization and workspace.',
    publishedBy: 'ChangeSessionScopeUseCase',
    when: 'workspaces',
  },
  {
    constant: 'SessionScopeChanged',
    description: 'A session moved to another organization.',
    publishedBy: 'ChangeSessionScopeUseCase',
    when: 'company && !workspaces',
  },
  {
    constant: 'SessionOrganizationChanged',
    description: 'A session lost the organization it acted for.',
    publishedBy: 'ChangeSessionOrganizationUseCase',
    when: 'company',
  },
  {
    constant: 'SessionWorkspaceChanged',
    description: 'A session lost the workspace it acted for.',
    publishedBy: 'ChangeSessionWorkspaceUseCase',
    when: 'workspaces',
  },
  {
    constant: 'SessionRevoked',
    description: 'A session was signed out.',
    publishedBy: 'RevokeSessionsUseCase',
  },
  {
    constant: 'UserCreated',
    description: 'An account was opened.',
    publishedBy: 'CreateUserUseCase',
  },
  {
    constant: 'UserDeleted',
    description: 'A person deleted their own account.',
    publishedBy: 'DeleteUserUseCase',
  },
  {
    constant: 'UserUpdated',
    description: 'A person changed their profile.',
    publishedBy: 'UpdateUserUseCase',
  },
  {
    constant: 'UserEmailChanged',
    description: 'A person signs in with another e-mail.',
    publishedBy: 'ChangeUserEmailUseCase',
    when: 'email_proof',
  },
  {
    constant: 'UserPhoneChanged',
    description: 'A person moved to another phone.',
    publishedBy: 'ChangeUserPhoneUseCase',
    when: 'phone_proof',
  },
  {
    constant: 'UserEmailVerified',
    description: 'A person proved their e-mail.',
    publishedBy: 'VerifyUserEmailUseCase',
    when: 'email_verification',
  },
  {
    constant: 'UserEmailVerified',
    description: 'A person proved the e-mail the team typed.',
    publishedBy: 'VerifyUserContactUseCase',
    when: 'contact_claim && email_proof && !email_verification',
  },
  {
    constant: 'UserPhoneVerified',
    description: 'A person proved the phone the team typed.',
    publishedBy: 'VerifyUserContactUseCase',
    when: 'contact_claim && phone_proof',
  },
  {
    constant: 'UserPasswordChanged',
    description: 'A person changed or reset their password.',
    publishedBy: 'ChangeUserPasswordUseCase',
    when: 'sign_in_password',
  },
  {
    constant: 'UserLastSignInChanged',
    description: 'A person signed in.',
    publishedBy: 'ChangeUserLastSignInUseCase',
  },
  {
    constant: 'UserSignInFailed',
    description: 'A sign-in with a wrong password was counted.',
    publishedBy: 'VerifyUserPasswordUseCase',
    when: 'sign_in_password',
  },
  {
    constant: 'UserSignInUnlocked',
    description: 'A locked sign-in was opened again.',
    publishedBy: 'UnlockUserSignInUseCase',
    when: 'sign_in_password',
  },
  {
    constant: 'UserRoleCreated',
    description: 'A person got their role in the product or in the team.',
    publishedBy: 'CreateUserRoleUseCase',
    when: '!company',
  },
  {
    constant: 'UserRoleChanged',
    description: 'A person of the team got another role.',
    publishedBy: 'ChangeUserRoleUseCase',
    when: '!company',
  },
  {
    constant: 'UserRoleDeleted',
    description: 'A person left the team.',
    publishedBy: 'DeleteUserRoleUseCase',
    when: '!company',
  },
  {
    constant: 'UserSocialIdentityCreated',
    description: 'A social account was linked to a person.',
    publishedBy: 'CreateUserSocialIdentityUseCase',
    when: 'sign_in_social',
  },
  {
    constant: 'UserSocialIdentityDeleted',
    description: 'A social account was unlinked.',
    publishedBy: 'DeleteUserSocialIdentityUseCase',
    when: 'sign_in_social',
  },
  {
    constant: 'WorkspaceCreated',
    description: 'A workspace was created.',
    publishedBy: 'CreateWorkspaceUseCase',
    when: 'workspaces',
  },
  {
    constant: 'WorkspaceUpdated',
    description: 'A workspace was renamed.',
    publishedBy: 'UpdateWorkspaceUseCase',
    when: 'workspaces',
  },
  {
    constant: 'WorkspaceDeleted',
    description: 'A workspace was deleted.',
    publishedBy: 'DeleteWorkspaceUseCase',
    when: 'workspaces',
  },
]

export function iamEventCatalogueOf(
  features: Features,
): readonly CatalogueEntry[] {
  return IAM_EVENTS.filter(
    ({ constant, when }) =>
      when === undefined || holds(when, features, constant),
  )
}

function quote(value: string): string {
  return `'${value.replaceAll("'", "\\'")}'`
}

/**
 * `packages/events` — the project's catalogue of events: the domains' event
 * contracts re-exported in one place (what a handler of `apps/workers`
 * imports), and the AsyncAPI document of the blueprint written from them
 * (`pnpm --filter ./packages/events run document`, run by `pnpm
 * api:generate`).
 */
export function generateEventsFiles(context: {
  features: Features
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
  project: string
  scope: string
}): GeneratedFiles {
  const catalogue = iamEventCatalogueOf(context.features)
  const constants = catalogue
    .map((entry) => entry.constant)
    .sort((left, right) => left.localeCompare(right))

  return {
    'biome.jsonc': renderBiomeConfig({
      kind: 'backend',
      nested: true,
      scope: context.scope,
    }),
    'package.json': renderManifest({
      dependencies: sortedRecord(context.dependencies),
      devDependencies: sortedRecord(context.devDependencies),
      exports: {
        '.': {
          default: './dist/index.js',
          import: './dist/index.js',
          types: './dist/index.d.ts',
        },
      },
      main: './dist/index.js',
      name: `${context.scope}/events`,
      private: true,
      scripts: {
        alias: 'tsc-alias -p tsconfig.build.json',
        build: 'tsc -b tsconfig.build.json && tsc-alias -p tsconfig.build.json',
        // The blueprint's Events tab, from the contracts: never by hand.
        document: `pnpm --filter '${context.scope}/events^...' run build && tsx scripts/document.ts`,
        typecheck: 'tsc --noEmit',
      },
      type: 'module',
      types: './dist/index.d.ts',
      version: '0.0.0',
    }),
    'README.md': `# ${context.scope}/events

Every event of the repository, in one place. A domain declares its events
beside its entities — \`entities/<aggregate>/<aggregate>.event.ts\`, the
payload its own entity schema plus \`identifier\` — and its use-cases publish
them; this package re-exports them for whoever reacts
(\`apps/${WORKERS_APP_NAME}\`) and lists them in \`src/events.constants.ts\`
with what each one announces and who publishes it.

\`pnpm --filter ./packages/events run document\` (run by \`pnpm
api:generate\`) writes the blueprint's AsyncAPI document,
\`blueprint/public/asyncapi/events.json\`, from that list, and the
blueprint's \`docs:sync\`, next in the chain, writes the Events tab from it.

A use-case publishes with \`this.publisherService.publish(Event, data)\`.
Inside its transaction the event waits for the outermost commit and is
dropped on a rollback. \`turystack.notifications.requested\` is the library's:
what \`notificationService.send\` publishes, and the one handler of
\`apps/${WORKERS_APP_NAME}\` that delivers every channel consumes.
`,
    'scripts/document.ts': `import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import brandData from '${context.scope}/brand/brand.json' with { type: 'json' }
import { asyncApiDocument } from '@turystack/nestjs-events'

import { PROJECT_EVENTS } from '../src/events.constants.js'

const workspaceRoot = path.resolve(import.meta.dirname, '../../..')
const { turystack } = JSON.parse(
  readFileSync(path.join(workspaceRoot, 'package.json'), 'utf8'),
) as {
  turystack: {
    blueprint: string
  }
}
const target = path.join(
  workspaceRoot,
  turystack.blueprint,
  'public/asyncapi/events.json',
)

mkdirSync(path.dirname(target), {
  recursive: true,
})
writeFileSync(
  target,
  \`\${JSON.stringify(
    asyncApiDocument({
      events: PROJECT_EVENTS,
      title: \`\${brandData.name} events\`,
      version: '1.0.0',
    }),
    null,
    2,
  )}\\n\`,
)
`,
    'src/events.constants.ts': `import type { AsyncApiEvent } from '@turystack/nestjs-events'
import { NotificationRequested } from '@turystack/nestjs-notifications'

import {
${constants.map((constant) => `  ${constant},`).join('\n')}
} from '${context.scope}/iam'

export const PROJECT_EVENTS: readonly AsyncApiEvent[] = [
${catalogue
  .map(
    (entry) => `  {
    description: ${quote(entry.description)},
    event: ${entry.constant},
    publishedBy: ${quote(entry.publishedBy)},
  },`,
  )
  .join('\n')}
  {
    consumedBy: [
      'SendNotificationHandler',
    ],
    description: 'A notification was asked for, after the commit that asked.',
    event: NotificationRequested,
    publishedBy: 'NotificationService.send',
  },
]
`,
    'src/index.ts': `export { NotificationRequested } from '@turystack/nestjs-notifications'
export {
${constants.map((constant) => `  ${constant},`).join('\n')}
} from '${context.scope}/iam'

export { PROJECT_EVENTS } from '@/events.constants.js'
`,
    'tsconfig.build.json': renderPackageBuildTsconfig([
      '../../domains/iam/tsconfig.build.json',
    ]),
    'tsconfig.json': renderPackageTsconfig(),
  }
}
