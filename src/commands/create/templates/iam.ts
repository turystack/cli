import { renderBiomeConfig } from '../../../workspace/biome.js'
import type { GeneratedFiles } from '../../../workspace/fs.js'
import type { SupportedLocale } from '../../../workspace/locales.js'
import type { Features } from '../questions/features.js'
import { iamDomainSources } from './iam/sources.js'
import {
  renderManifest,
  renderPackageBuildTsconfig,
  renderPackageTsconfig,
  sortedRecord,
} from './tsconfig.js'

// turystack-proof:pattern-data — this file emits a package as source text.

/** What the README of the domain says of who a person acts for, by who owns the data. */
function readmeOf(features: Features) {
  if (!features.has('company')) {
    return {
      aggregates: 'user-role',
      opening: `Identity and access: the person, the role they hold on each application, and
the permissions it gives them.`,
      ownAccount: 'their profile and their sessions',
      recipients: `people by id. The lib also asks for the team of a company, which does not
exist here: those answers are empty.`,
      seeded: 'the roles the product ships, and the permissions',
      session: `2. find the role         user_role, for the application → the customer's, or the team's
3. resolve permissions   role → role_permission → keys   → for that application
4. issue the session     user_id, client, permissions[]
\`\`\`

Step 2 is \`CompleteSignInOrchestrator\`: who enters the customers' application
for the first time receives the customer role there, and who holds no role of
the team is refused by the backoffice — the team joins by invitation. The
session is a row, opened at the code exchange by the API's \`SessionLedger\`
and read by \`FindAccessProfileUseCase\` on every request — so revoking it, or
changing the person's role, takes effect on the next request.`,
    }
  }

  const workspaces = features.has('workspaces')
  const founding = features.has('company_invite_only')
    ? `

Nobody founds an organization alone here. The backoffice creates it by
\`InviteOrganizationOrchestrator\`: the organization${workspaces ? ', its default workspace' : ''} and the
invitation of its first owner, in one transaction. While nobody belongs to it,
\`InviteFirstOwnerOrchestrator\` invites another contact.`
    : ''

  return {
    aggregates: workspaces
      ? 'organization/ · workspace/ · membership'
      : 'organization/ · membership',
    opening: `Identity and access: the person, the organizations they act for, and the
permissions they hold there.`,
    ownAccount: features.has('open_sign_up')
      ? 'their profile, and founding an\norganization'
      : 'their profile and their sessions',
    recipients: `people by id, the team of an organization${workspaces ? ' or of a workspace' : ''} that holds the
topic's permission, and who runs the organization when a mandatory notice
would reach nobody. Another domain's topic with \`recipients: 'team'\` needs
nothing more.`,
    seeded: `the platform organization, the roles
the product ships, and the permissions`,
    session: `2. list memberships      organizations they belong to    → one, or a choice
3. resolve permissions   role → role_permission → keys   → for that scope
4. issue the session     user_id, organization_id, ${workspaces ? 'workspace_id, ' : ''}permissions[]
\`\`\`

Step 2 is \`CompleteSignInOrchestrator\`: one organization of the kind the client acts
for is chosen for the person, several send them to choose
(\`ChooseOrganizationOrchestrator\`), none leaves the session with no scope. The session
is a row, opened at the code exchange by the API's \`SessionLedger\` and read by
\`FindAccessProfileUseCase\` on every request — so revoking it, or switching it to
another organization (\`SwitchSessionOrchestrator\`), takes effect on the next request.${founding}`,
  }
}

/**
 * `domains/iam` — who a person is, which customers they act for, and what they
 * are allowed to do there.
 *
 * The tables, the entities and the rules are the ones `turystack-modeling-pattern` ›
 * `10-model-iam.md` describes. A difference between the two is a bug in
 * whichever moved.
 */
export function generateIamFiles(context: {
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
  /** Every locale the product ships: the ones its own roles are written in, where texts are kept per language. */
  locales?: readonly SupportedLocale[]
  scope: string
  features: Features
}): GeneratedFiles {
  const scope = context.scope
  const readme = readmeOf(context.features)
  const password = context.features.has('sign_in_password')
  const ways = [
    ...(password
      ? [
          'password',
        ]
      : []),
    ...(context.features.has('sign_in_social')
      ? [
          'social',
        ]
      : []),
    ...(context.features.has('sign_in_code')
      ? [
          'code',
        ]
      : []),
  ].join(' · ')
  const passwordLimit = password
    ? `A password sign-in locks for 15 minutes after five wrong passwords in a row
(\`entities/user/user.constants.ts\`), and a right one clears the count; while
locked it answers as a wrong password does, so the lock tells nobody that the
address holds an account.
`
    : ''
  const whatsApp = context.features.has('phone_proof')
  const whatsAppReadme = whatsApp
    ? ` The code of a phone number goes by
WhatsApp: the authentication template of \`notifications/whatsapp/\`
(\`iam.code\`, its copy-code button), sent to the number in \`target\`; \`WHATSAPP_DELIVERY=local\` keeps it in the local inbox,
\`meta\` sends it through Meta's Cloud API. The phone change
(\`RequestPhoneChangeOrchestrator\`, \`ConfirmPhoneChangeOrchestrator\`) saves
a number only once its code came back.`
    : context.features.has('phone')
      ? ` E-mail only: there is no phone channel,
and \`phone_verified_at\` stays null until there is one.`
      : ' E-mail only: there is no phone channel.'

  const topics = [
    '`codeTopic`',
    ...(context.features.has('invite_email') ||
    context.features.has('invite_whatsapp')
      ? [
          '`invitationTopic`',
        ]
      : []),
    ...(context.features.has('email_proof')
      ? [
          '`emailChangedTopic`',
        ]
      : []),
    ...(context.features.has('company') && context.features.has('notice_email')
      ? [
          '`organizationSuspendedTopic`',
        ]
      : []),
    ...(password && context.features.has('notice_email')
      ? [
          '`passwordChangedTopic`',
        ]
      : []),
    ...(context.features.has('email_proof') && whatsApp
      ? [
          '`phoneChangedTopic`',
        ]
      : []),
  ].join(', ')

  return {
    'biome.jsonc': renderBiomeConfig({
      kind: 'backend',
      nested: true,
      scope,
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
      name: `${scope}/iam`,
      private: true,
      scripts: {
        alias: 'tsc-alias -p tsconfig.build.json',
        build: 'tsc -b tsconfig.build.json && tsc-alias -p tsconfig.build.json',
        // Unit and database cases in one run; Postgres must answer
        // (`vitest.global.ts` creates the run's database).
        test: 'vitest run',
        'test:coverage': 'vitest run --coverage',
        typecheck: 'tsc --noEmit',
      },
      type: 'module',
      types: './dist/index.d.ts',
      version: '0.0.0',
    }),
    'README.md': `# ${scope}/iam

${readme.opening}

\`\`\`text
database.tables.ts   each table's entity and soft delete, registered once
entities/            one folder per aggregate: schema · types · entity · mock · index,
│                    and {entity}.constants.ts once a rule reads a constant
├── user/ · ${context.features.has('sign_in_social') ? 'user-social-identity/ · ' : ''}otp/ · session/
└── ${readme.aggregates}/ · invitation/ · role/ · permission/
notifications/       one topic per thing a person is told, listed in iam.topics.ts,
│                    with its templates in emails/${whatsApp ? ' and whatsapp/' : ''};
│                    iam.notification-recipients.ts says who each one reaches
support/             only what no aggregate owns
├── crypto/          the hash ${password ? 'the password and the code share' : 'a code is kept as'}
├── iam.exceptions.ts · iam.providers.ts · iam.authority.ts
└── iam.seed.ts · iam.seed.data.ts  brings the database in line with the catalogue
use-cases/{context}/{operation}/   one context's table, one operation
orchestrators/{context}/{operation}/  an operation over several contexts, in one transaction
\`\`\`

| Where | What it owns |
| --- | --- |
| \`<aggregate>.schema.ts\` | the row, its closed sets (from \`${scope}/database\`'s \`schema/iam.enums.ts\`) and its Identity |
| \`<aggregate>.constants.ts\` | every limit, lifetime and reserved key a rule of the aggregate reads |
| \`<aggregate>.entity.ts\` | the invariants — what may be true of a row |
| \`<aggregate>.mock.ts\` | the builder a test uses instead of a database |
| \`use-cases/<context>/<operation>/\` | one operation over its context's tables: \`role\` writes \`role\` and \`role_permission\`, nothing else |
| \`orchestrators/<context>/<operation>/\` | the order of use-cases an operation composes; never a query of its own |

A screen's read is one statement: the context's repository with \`with\`, each
relation hydrated as its entity, or only the \`columns\` the screen shows.

One test file sits beside each operation, \`<operation>.test.ts\`, with two
kinds of cases. Unit cases (\`it\`) mock everything. Database cases
(\`withDatabase\` from \`@turystack/nestjs-testing/database\`) run the same
operation on the real repositories, each in a transaction that rolls back,
on a copy of the database the run creates on \`TEST_DATABASE_URL\`'s server
and drops at the end — what only the database can prove: the query, the
constraint, the transaction. \`pnpm test\` runs both; every file of \`src\`
that holds a rule has its test and 85% coverage (\`pnpm test:coverage\`).

The model these follow is \`turystack-modeling-pattern\` › \`10-model-iam.md\`,
installed into \`.claude/skills\`. A table, a column or a rule that differs
from it is a bug in one of the two.

## The shape of a session

\`\`\`text
1. prove identity        ${ways.padEnd(32)}→ the person
${readme.session}

## Limits

Issuing a code is limited per purpose and target
(\`entities/otp/otp.constants.ts\`): past it the request is refused with
\`iam.otp_limit_exceeded\` and nothing is sent; a code takes five wrong tries.
A second code to the same target waits a minute after the first.
${passwordLimit}
## What leaves the domain

Codes and invitation links are credentials, so IAM sends them itself: the
use-case that mints one injects \`NotificationService\` of
\`@turystack/nestjs-notifications\` and sends the topic of \`notifications/\`
— ${topics} — to the contact,
in the reader's locale; an invitation's link is built from \`AUTH_APP_URL\`${
      context.features.has('invite_link')
        ? `
and handed to whoever invites, to copy: it proves no contact until a code does`
        : ''
    }.
They are mandatory: no preference turns a credential off. An e-mail
template is only its body — a title, a paragraph, the code or the button, a
muted note, from the lib's \`EmailHeading\`, \`EmailText\`, \`EmailCode\` and
\`EmailButton\` — and the workers wrap it in the brand's layout
(\`packages/brand\`): the logo, the signature, and the test banner on every
stage but prd.${whatsAppReadme}

\`IamNotificationRecipients\` is what the worker asks who a topic reaches:
${readme.recipients}

Not here yet: seats (\`IAM-20\`) wait for billing — the flow that invites\nreads the plan's limit before it calls \`InviteMemberOrchestrator\` — and
erasure (\`IAM-21\`) waits for the other domains it runs after.

## The seed

\`SeedIam\` brings the database in line with the catalogue in the source
(\`entities/permission/permission.constants.ts\`,
\`entities/role/role.constants.ts\`) — ${readme.seeded}. It is idempotent and runs on every
deploy, and it reports what the table holds and the code does not. Every role
holds the keys of the person's own account — ${readme.ownAccount} — for the
audiences it serves (\`Role.ownAccountKeys\`).
`,
    ...iamDomainSources(scope, context.features, context.locales),
    'tsconfig.build.json': renderPackageBuildTsconfig([
      '../../packages/database/tsconfig.build.json',
      '../../packages/oauth-clients/tsconfig.build.json',
    ]),
    'tsconfig.json': renderPackageTsconfig(),
    'vitest.config.ts': `import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { backend } from '@turystack/backend-config/vitest'

const root = path.dirname(fileURLToPath(import.meta.url))

export default backend({
  alias: {
    '@': path.resolve(root, 'src'),
  },
  globalSetup: [
    './vitest.global.ts',
  ],
  include: [
    'src/**/*.test.ts',
  ],
  setupFiles: [
    './vitest.setup.ts',
  ],
})
`,
    'vitest.global.ts': `import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { testDatabase } from '@turystack/nestjs-testing/database'

const root = path.dirname(fileURLToPath(import.meta.url))

export const { setup, teardown } = testDatabase({
  environmentFile: path.resolve(root, '../../.env'),
  migrationsFolder: path.resolve(root, '../../packages/database/drizzle'),
})
`,
    'vitest.setup.ts': `import { passThroughTransactions } from '@turystack/nestjs-database/testing'

passThroughTransactions()
`,
  }
}
