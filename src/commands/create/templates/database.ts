import { renderBiomeConfig } from '../../../workspace/biome.js'
import type { GeneratedFiles } from '../../../workspace/fs.js'
import { marketOf } from '../../../workspace/market.js'
import { camelCase } from '../../../workspace/names.js'
import type { Features } from '../questions/features.js'
import { resolveTree } from './conditions.js'
import { LOCAL_AWS_REGION } from './local-aws.js'
import {
  renderManifest,
  renderPackageBuildTsconfig,
  renderPackageTsconfig,
  sortedRecord,
} from './tsconfig.js'

// turystack-proof:pattern-data — this file emits a package as source text.

/**
 * The `database` package — the schema, its relations and its migrations.
 *
 * It is a package rather than a folder inside the API because persistence is
 * shared: a handler app, a second API and the migration CLI all read the same
 * schema, and the first one to keep a private copy has forked it.
 */
/**
 * Every table the IAM model declares, in the order `role` and the rest are
 * written in `schema/iam.ts`.
 *
 * It exists once because two files need it: the schema declares the tables, and
 * `database.migration.ts` has to export each one at the top level for
 * drizzle-kit to see it. `database.test.ts` compares this list against the
 * schema, so a table added to one and not the other fails rather than silently
 * dropping out of the migrations.
 */
export function iamTablesOf(features: Features): readonly string[] {
  return [
    'iam_invitation',
    ...(features.has('company')
      ? [
          'iam_membership',
          'iam_organization',
        ]
      : []),
    'iam_otp',
    'iam_permission',
    'iam_role',
    'iam_role_permission',
    'iam_session',
    'iam_user',
    ...(features.has('company')
      ? []
      : [
          'iam_user_role',
        ]),
    ...(features.has('sign_in_social')
      ? [
          'iam_user_social_identity',
        ]
      : []),
    ...(features.has('workspaces')
      ? [
          'iam_workspace',
        ]
      : []),
  ]
}

/**
 * The test audience's ledger (\`@turystack/nestjs-testing\` checks it at
 * boot), declared at the end of the schema and exported beside the IAM
 * tables so drizzle-kit migrates it.
 */
export const TEST_AUDIENCE_TABLES = [
  'test_run',
  'test_run_entry',
] as const

/**
 * The sign-ins in progress (\`@turystack/nestjs-oauth/postgresql\`): spread
 * into the schema by \`oauthStoreTables(schema)\`, so \`/authorize\` on one API
 * task and \`/token\` on another read the same rows, with no Redis.
 */
export const OAUTH_STORE_TABLES = [
  'oauth_store_record',
] as const

/**
 * The transactional outbox (\`@turystack/nestjs-events/outbox\`): spread
 * into the schema by \`eventOutboxTables(schema)\`, so an event published
 * inside a transaction is written with the write it announces, and the
 * relay the workers stack deploys resends what a crash left unsent.
 */
export const EVENT_OUTBOX_TABLES = [
  'outbox_event',
] as const

/**
 * What `@turystack/nestjs-notifications/postgresql` keeps: the in-app inbox,
 * one row per message delivered, what a person turned off, and their devices.
 * The library asks for the four together, whatever the channels chosen.
 */
export const NOTIFICATION_TABLES = [
  'notification',
  'notification_delivery',
  'notification_preference',
  'notification_push_device',
] as const

/** The history (`domains/audit`), in a project that keeps one. */
export const AUDIT_TABLES = [
  'audit_event',
] as const

export function generateDatabaseFiles(context: {
  /** What \`user.locale\` holds until the person says otherwise. */
  baseLocale: string
  /** Where the product's people are, ISO alpha-2; Brazil when not said. */
  country?: string
  /** Every locale the product ships, the base first; the base alone when not said. */
  locales?: readonly string[]
  scope: string
  databaseName: string
  project: string
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
  features: Features
}): GeneratedFiles {
  const provesPhone = context.features.has('phone_proof')
  const provesEmail = context.features.has('email_proof')
  const redis = context.features.has('redis')
  const contentLocales = context.locales ?? [
    context.baseLocale,
  ]
  const onlyEmail = `/** E-mail only: a code goes to a phone once a phone channel exists. */
export const OTP_CHANNELS = [
  'email',
] as const`
  const otpChannels = provesPhone
    ? `/** Where a code goes, in \`target\`. */
export const OTP_CHANNELS = [
${provesEmail ? "  'email',\n" : ''}  'whatsapp',
] as const`
    : onlyEmail

  const files = {
    'biome.jsonc': renderBiomeConfig({
      kind: 'backend',
      nested: true,
      scope: context.scope,
    }),
    'drizzle.config.ts': `import { envSchema, readEnvironment } from '@turystack/nestjs-config/env'
import { defineConfig } from 'drizzle-kit'

// Read the way the API reads it: the variable the pipeline or a migration task
// injects wins, the repository's \`.env\` fills in only what is unset, and the
// catalogue's validator refuses anything that is not a Postgres URL.
//
// Migrations go to Postgres itself: behind a pooler in transaction mode
// DATABASE_URL names the pooler and DATABASE_DIRECT_URL the server.
const { DATABASE_DIRECT_URL, DATABASE_URL } = readEnvironment({
  envFilePath: '../../.env',
  schema: envSchema('DATABASE_URL', 'DATABASE_DIRECT_URL'),
})

export default defineConfig({
  casing: 'snake_case',
  dbCredentials: {
    url: DATABASE_DIRECT_URL ?? DATABASE_URL,
  },
  dialect: 'postgresql',
  out: './drizzle',
  schema: './src/database.migration.ts',
})
`,
    ...(redis
      ? {}
      : {
          'dynamodb.config.ts': `import { envSchema, readEnvironment } from '@turystack/nestjs-config/env'
import { defineDynamodbMigration } from '@turystack/nestjs-database/migrate'
import { IDEMPOTENCY_TABLE } from '@turystack/nestjs-idempotency/table'

const { AWS_ENDPOINT_URL, STAGE } = readEnvironment({
  envFilePath: '../../.env',
  schema: envSchema('AWS_ENDPOINT_URL', 'STAGE'),
})

// The one definition of the project's DynamoDB tables: \`pnpm database:migrate\`
// creates and updates them, here and on a stage. On a stage its role reaches
// only the tables \`infra/infra.ts\` names. The workers' table is not here:
// their own deploy creates it.
export default defineDynamodbMigration({
  // Floci, on a developer machine.
  ...(AWS_ENDPOINT_URL && {
    endpoint: AWS_ENDPOINT_URL,
    region: '${LOCAL_AWS_REGION}',
  }),
  tablePrefix: \`\${STAGE}-${context.project}-\`,
  tables: [
    IDEMPOTENCY_TABLE,
  ],
  tags: {
    'turystack:project': '${context.project}',
    'turystack:stage': STAGE,
  },
})
`,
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
      name: `${context.scope}/database`,
      private: true,
      scripts: {
        alias: 'tsc-alias -p tsconfig.build.json',
        build: 'tsc -b tsconfig.build.json && tsc-alias -p tsconfig.build.json',
        'database:generate': 'drizzle-kit generate',
        ...(redis
          ? {}
          : {
              'database:migrate:dynamodb': 'turystack-database dynamodb',
            }),
        'database:migrate:postgres': 'turystack-database postgres',
        'database:studio': 'drizzle-kit studio',
        test: 'vitest run',
        'test:coverage': 'vitest run --coverage',
        typecheck: 'tsc --noEmit',
      },
      type: 'module',
      types: './dist/index.d.ts',
      version: '0.0.0',
    }),
    'README.md': `# ${context.scope}/database

The product's persistence: the Drizzle schema, its relations, and the migrations
generated from them.

\`\`\`bash
pnpm database:generate   # write a migration from the schema
pnpm database:migrate    # ${
      redis
        ? 'apply pending migrations'
        : 'apply pending migrations, and sync the DynamoDB tables'
    }
pnpm database:studio     # browse the database
\`\`\`

\`DATABASE_URL\` comes from the environment, or from the repository's root
\`.env\` when the environment does not set it (a CI job or the migration task
injects its own). The local
PostgreSQL service it points at is \`postgres\` in the root
\`docker-compose.yml\` (database \`${context.databaseName}\`).

${
  redis
    ? ''
    : `\`dynamodb.config.ts\` defines the DynamoDB tables: today, the API's idempotency
keys. \`pnpm database:migrate:dynamodb\` creates what is missing and updates in
place what loses nothing; with \`--dry-run\` it only says what it would do.
A changed key is refused, and an index or a table that left the file is
reported and kept: each takes a script of its own, run alongside the deploy.

`
}Each domain declares its tables in \`src/schema/<domain>.ts\`, with the closed
sets of its columns in \`<domain>.enums.ts\` beside it, and
\`src/schema/database.ts\` joins them. The ones that ship here are what
authentication needs; the domain that owns them lives in \`domains/\`.

This package declares the tables; it does not say what they hydrate into. Each
domain registers its own tables' entity and soft-delete column in its
\`src/database.tables.ts\` (\`defineDatabaseTables\` plus a
\`DatabaseTableRegistry\` augmentation), because the entity belongs to the
domain and importing it here would make the two packages depend on each other.
`,
    'src/database.migration.ts': `import {
  createSchemaBuilder,
  materializeSchema,
} from '@turystack/nestjs-database/postgresql'

import { databaseSchema } from './schema/database.js'

export const tables = materializeSchema(databaseSchema(createSchemaBuilder()))

// One export per table: drizzle-kit reads only what this file exports.
${[
  ...iamTablesOf(context.features),
  ...(context.features.has('audit') ? AUDIT_TABLES : []),
  ...TEST_AUDIENCE_TABLES,
  ...OAUTH_STORE_TABLES,
  ...EVENT_OUTBOX_TABLES,
  ...NOTIFICATION_TABLES,
]
  .map(
    (table) =>
      `export const ${camelCase(table.replaceAll('_', '-'))} = tables.${table}`,
  )
  .join('\n')}
`,
    'src/index.ts': `export { tables } from './database.migration.js'
// turystack:if audit
export * from './schema/audit.enums.js'
// turystack:end
// turystack:if localized_content
export * from './schema/content.enums.js'
// turystack:end
export { databaseRelations, databaseSchema } from './schema/database.js'
export * from './schema/iam.enums.js'
`,
    ...(context.features.has('audit')
      ? {
          'src/schema/audit.enums.ts': `/** What the history records: \`<subject>_<past participle>\`, one list for every domain. */
export const AUDIT_EVENT_ACTIONS = [
// turystack:if email_proof
  'email_changed',
// turystack:end
// turystack:if email_verification || contact_claim && email_proof
  'email_verified',
// turystack:end
  'invitation_revoked',
// turystack:if invite_link
  'invitation_verified',
// turystack:end
  'member_invited',
  'member_joined',
  'member_removed',
  'member_role_changed',
// turystack:if company
  'organization_created',
  'organization_deleted',
  'organization_reinstated',
  'organization_suspended',
  'organization_updated',
// turystack:end
// turystack:if sign_in_password
  'password_changed',
// turystack:end
// turystack:if phone_proof
  'phone_changed',
// turystack:end
// turystack:if contact_claim && phone_proof
  'phone_verified',
// turystack:end
  'role_created',
  'role_deleted',
  'role_updated',
  'session_created',
  'session_revoked',
// turystack:if company
  'session_scope_changed',
// turystack:end
  'user_created',
  'user_deleted',
// turystack:if sign_in_social
  'user_social_identity_linked',
  'user_social_identity_unlinked',
// turystack:end
  'user_updated',
  'verification_code_requested',
// turystack:if workspaces
  'workspace_created',
  'workspace_deleted',
  'workspace_updated',
// turystack:end
] as const

export const AUDIT_EVENT_ACTOR_KINDS = [
  'user',
  'operator',
  'system',
  'provider',
] as const
`,
          'src/schema/audit.ts': `import { sql } from 'drizzle-orm'

import { defineDatabaseSchema } from '@turystack/nestjs-database'

import { AUDIT_EVENT_ACTIONS, AUDIT_EVENT_ACTOR_KINDS } from './audit.enums.js'
import { writtenAt } from './columns.js'
import { SESSION_CLIENTS } from './iam.enums.js'
import { defineRelations } from './relations.js'

export const auditTables = defineDatabaseSchema((schema) => ({
  // The history: append-only, laid out as @turystack/nestjs-audit writes it.
  audit_event: schema.table(
    {
      audit_event_id: schema.id('aud'),
// turystack:if company
      organization_id: schema.idRef('org'),
// turystack:end
// turystack:if workspaces
      workspace_id: schema.idRef('wks'),
// turystack:end
      actor_user_id: schema.idRef('usr'),
      session_id: schema.idRef('ses'),
      action: schema.text({ enum: AUDIT_EVENT_ACTIONS }).notNull(),
      actor_kind: schema.text({ enum: AUDIT_EVENT_ACTOR_KINDS }).notNull(),
      client: schema.text({ enum: SESSION_CLIENTS }),
      subject: schema.jsonb().$type<Record<string, unknown>>().notNull(),
      changes: schema
        .jsonb()
        .$type<Record<string, { after: unknown; before: unknown }>>()
        .notNull(),
      ip_address: schema.text(),
      user_agent: schema.text(),
      correlation_code: schema.text(),
      fact_reference: schema.text().notNull(),
      occurred_at: schema.timestamp({ withTimezone: true }).notNull(),
      created_at: writtenAt(schema),
      updated_at: writtenAt(schema),
    },
    (table, tables) => [
// turystack:if company
      schema
        .foreignKey({
          columns: [table.organization_id],
          foreignColumns: [tables.iam_organization.organization_id],
          name: 'audit_event_organization_fk',
        })
        .onDelete('restrict'),
// turystack:end
// turystack:if workspaces
      schema
        .foreignKey({
          columns: [table.workspace_id],
          foreignColumns: [tables.iam_workspace.workspace_id],
          name: 'audit_event_workspace_fk',
        })
        .onDelete('restrict'),
// turystack:end
      schema
        .foreignKey({
          columns: [table.actor_user_id],
          foreignColumns: [tables.iam_user.user_id],
          name: 'audit_event_actor_user_fk',
        })
        .onDelete('restrict'),
      schema
        .foreignKey({
          columns: [table.session_id],
          foreignColumns: [tables.iam_session.session_id],
          name: 'audit_event_session_fk',
        })
        .onDelete('restrict'),
      // One row per fact, however many times it is delivered.
      schema.uniqueIndex('audit_event_fact_reference_key').on(table.fact_reference),
      schema.check(
        'audit_event_actor_user_kind',
        sql\`(actor_user_id is not null) = (actor_kind in ('user', 'operator'))\`,
      ),
      schema.check(
        'audit_event_session_actor',
        sql\`session_id is null or actor_user_id is not null\`,
      ),
      schema.check(
        'audit_event_request_origin_person',
        sql\`actor_kind in ('user', 'operator') or num_nonnulls(ip_address, user_agent) = 0\`,
      ),
// turystack:if workspaces
      schema.check(
        'audit_event_workspace_in_organization',
        sql\`workspace_id is null or organization_id is not null\`,
      ),
// turystack:end
// turystack:if company
      schema
        .index('audit_event_history_idx')
        .on(
          table.organization_id,
          table.occurred_at.desc(),
          table.audit_event_id.desc(),
        ),
      schema
        .index('audit_event_action_idx')
        .on(table.organization_id, table.action, table.occurred_at.desc()),
// turystack:else
      schema
        .index('audit_event_history_idx')
        .on(table.occurred_at.desc(), table.audit_event_id.desc()),
      schema
        .index('audit_event_action_idx')
        .on(table.action, table.occurred_at.desc()),
// turystack:end
      schema
        .index('audit_event_actor_idx')
        .on(table.actor_user_id, table.occurred_at.desc()),
    ],
  ),
}))

export const auditRelations = defineRelations((tables, { relations }) => ({
  auditEventRelations: relations(tables.audit_event, ({ one }) => ({
    actor_user: one(tables.iam_user, {
      fields: [tables.audit_event.actor_user_id],
      references: [tables.iam_user.user_id],
    }),
// turystack:if company
    organization: one(tables.iam_organization, {
      fields: [tables.audit_event.organization_id],
      references: [tables.iam_organization.organization_id],
    }),
// turystack:end
  })),
}))
`,
        }
      : {}),
    'src/schema/columns.test.ts': `import { createSchemaBuilder } from '@turystack/nestjs-database/postgresql'
import { getTableConfig, pgTable } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import { writtenAt } from './columns.js'

describe('writtenAt', () => {
  it('is an instant the database writes when the row has none', () => {
    const table = pgTable('product', {
      created_at: writtenAt(createSchemaBuilder()),
    })
    const [column] = getTableConfig(table).columns

    expect(column?.getSQLType()).toBe('timestamp with time zone')
    expect(column?.notNull).toBe(true)
    expect(column?.hasDefault).toBe(true)
  })
})
`,
    'src/schema/columns.ts': `import type { PgSchemaBuilder } from '@turystack/nestjs-database'

/** The instant the database writes by itself: \`created_at\` and \`updated_at\` of every table. */
export function writtenAt(schema: Pick<PgSchemaBuilder, 'timestamp'>) {
  return schema.timestamp({ withTimezone: true }).notNull().defaultNow()
}
`,
    ...(context.features.has('localized_content')
      ? {
          'src/schema/content.enums.ts': `/**
 * The languages what a person writes for others to read is kept in: each
 * \`i18nText\` column holds the text as it was written and one per language. The
 * API reads it in the reader's (\`x-locale\`, their profile's, \`Accept-Language\`).
 */
export const CONTENT_LOCALES = [
${contentLocales.map((locale) => `  '${locale}',`).join('\n')}
] as const

export type ContentLocale = (typeof CONTENT_LOCALES)[number]

/** One text in every language: a missing one does not compile. */
export type ContentTexts = Readonly<Record<ContentLocale, string>>

/** The language the product's own content is written in first. */
export const CONTENT_REFERENCE_LOCALE = '${context.baseLocale}' satisfies ContentLocale
`,
        }
      : {}),
    'src/schema/database.ts': `import {
  defineDatabaseRelations,
  defineDatabaseSchema,
  type InferDatabaseConfig,
} from '@turystack/nestjs-database'

// turystack:if audit
import { auditRelations, auditTables } from './audit.js'
// turystack:end
import { iamRelations, iamTables } from './iam.js'
import { platformTables } from './platform.js'

/** Every domain's tables: a new domain is one file beside this one, spread here. */
export const databaseSchema = defineDatabaseSchema((schema) => ({
  ...iamTables(schema),
// turystack:if audit
  ...auditTables(schema),
// turystack:end
  ...platformTables(schema),
}))

export const databaseRelations = defineDatabaseRelations(
  databaseSchema,
  (tables, helpers) => ({
    ...iamRelations(tables, helpers),
// turystack:if audit
    ...auditRelations(tables, helpers),
// turystack:end
  }),
)

declare module '@turystack/nestjs-database' {
  interface DatabaseServiceRegistry
    extends InferDatabaseConfig<
      ReturnType<typeof databaseSchema>,
      ReturnType<typeof databaseRelations>
    > {}
}
`,
    'src/schema/iam.enums.ts': `/**
 * The closed sets of the \`iam\` \`text\` columns, declared once: the column
 * is \`schema.text({ enum })\` over the list, and the domain's schema
 * \`z.enum(list)\` — so the row the repository returns is already typed, and a
 * new value is an edit here and no migration.
 */

/** The zone of a person whose browser reported none: the main one of the product's country. */
export const DEFAULT_TIME_ZONE = '${marketOf(context.country).timeZone}'

export const OTP_PURPOSES = [
// turystack:if email_proof
  'email_change',
// turystack:end
// turystack:if email_verification
  'email_verification',
// turystack:end
// turystack:if sign_in_password
  'password_reset',
// turystack:end
// turystack:if phone_proof
  'phone_change',
// turystack:end
// turystack:if phone && !phone_proof
  'phone_verification',
// turystack:end
// turystack:if sign_in_code
  'sign_in',
// turystack:end
// turystack:if contact_code
  'sign_up',
// turystack:end
] as const

${otpChannels}

/** One OAuth client per audience a person signs in to; \`add audience\` appends its own. */
export const SESSION_CLIENTS = [
// turystack:if company
  'console',
// turystack:else
  'customer',
// turystack:end
  'backoffice',
  // turystack:audience-enum
] as const

export const SESSION_METHODS = [
// turystack:if sign_in_password
  'password',
// turystack:end
// turystack:if sign_in_social
  'social',
// turystack:end
// turystack:if account_code
  'code',
// turystack:end
] as const

export const SESSION_STATUSES = [
  'active',
  'revoked',
  'expired',
] as const

export const SESSION_REVOKE_REASONS = [
  'account_deleted',
  'sign_out',
  'signed_out_elsewhere',
// turystack:if sign_in_password
  'password_changed',
// turystack:end
  'refresh_reuse',
] as const

// turystack:if company
export const ORGANIZATION_KINDS = [
  'customer',
  'platform',
] as const

export const ORGANIZATION_STATUSES = [
  'active',
  'suspended',
] as const

// turystack:end
// turystack:if workspaces
export const WORKSPACE_MODES = [
  'single',
  'multi',
] as const

// turystack:end
// turystack:if company
export const MEMBERSHIP_STATUSES = [
  'active',
  'suspended',
] as const

// turystack:end
export const INVITATION_STATUSES = [
  'pending',
  'accepted',
  'revoked',
  'expired',
] as const

// turystack:if company
export const ROLE_KINDS = [
  'environment',
  'organization',
  'platform',
] as const
// turystack:else
/** Who holds the role: a customer of the product, or its team. */
export const ROLE_AUDIENCES = [
  'customer',
  'platform',
] as const
// turystack:end

/** The audiences a permission key belongs to: the sign-in's own, and every client's. */
export const AUDIENCES = [
  'auth',
  ...SESSION_CLIENTS,
] as const

// turystack:if sign_in_social
export const SOCIAL_PROVIDERS = [
// turystack:if sign_in_apple
  'apple',
// turystack:end
// turystack:if sign_in_facebook
  'facebook',
// turystack:end
// turystack:if sign_in_google
  'google',
// turystack:end
// turystack:if sign_in_microsoft
  'microsoft',
// turystack:end
] as const
// turystack:end
`,
    'src/schema/iam.ts': `import { sql } from 'drizzle-orm'

import { defineDatabaseSchema } from '@turystack/nestjs-database'

import { writtenAt } from './columns.js'
// turystack:if localized_content
import { CONTENT_LOCALES } from './content.enums.js'
// turystack:end
import {
  AUDIENCES,
  DEFAULT_TIME_ZONE,
  INVITATION_STATUSES,
// turystack:if company
  MEMBERSHIP_STATUSES,
  ORGANIZATION_KINDS,
  ORGANIZATION_STATUSES,
// turystack:end
  OTP_CHANNELS,
  OTP_PURPOSES,
// turystack:if company
  ROLE_KINDS,
// turystack:else
  ROLE_AUDIENCES,
// turystack:end
  SESSION_CLIENTS,
  SESSION_METHODS,
  SESSION_REVOKE_REASONS,
  SESSION_STATUSES,
// turystack:if sign_in_social
  SOCIAL_PROVIDERS,
// turystack:end
// turystack:if workspaces
  WORKSPACE_MODES,
// turystack:end
} from './iam.enums.js'
import { defineRelations } from './relations.js'

export const iamTables = defineDatabaseSchema((schema) => ({
  iam_user: schema.table(
    {
      user_id: schema.id('usr'),
      name: schema.text().notNull(),
      avatar_url: schema.text(),
// turystack:if email_required
      email: schema.text().notNull(),
// turystack:end
// turystack:if email && !email_required
      email: schema.text(),
// turystack:end
// turystack:if phone_required
      phone: schema.text().notNull(),
// turystack:end
// turystack:if phone && !phone_required
      phone: schema.text(),
// turystack:end
// turystack:if sign_in_password
      password_hash: schema.text(),
// turystack:end
      time_zone: schema.text().notNull().default(DEFAULT_TIME_ZONE),
      locale: schema.text().notNull().default('${context.baseLocale}'),
// turystack:if sign_in_password
      failed_sign_in_attempts: schema.integer().notNull().default(0),
// turystack:end
// turystack:if email
      email_verified_at: schema.timestamp({ withTimezone: true }),
// turystack:end
// turystack:if phone
      phone_verified_at: schema.timestamp({ withTimezone: true }),
// turystack:end
// turystack:if sign_in_password
      password_changed_at: schema.timestamp({ withTimezone: true }),
// turystack:end
      last_signed_in_at: schema.timestamp({ withTimezone: true }),
// turystack:if sign_in_password
      sign_in_unlocks_at: schema.timestamp({ withTimezone: true }),
// turystack:end
      created_at: writtenAt(schema),
      updated_at: writtenAt(schema),
      deleted_at: schema.timestamp({ withTimezone: true }),
      created_by: schema.text(),
      updated_by: schema.text(),
      deleted_by: schema.text(),
    },
    (table) => [
// turystack:if email_required && !email_verification || email_required && !sign_up_phone_code
      schema.uniqueIndex('user_email_key').on(table.email),
// turystack:end
// turystack:if email_verification && sign_up_phone_code
// turystack:if contact_claim_by_either
      // A proved address is held, and so is one the team typed until its person claims the account.
      schema
        .uniqueIndex('user_email_key')
        .on(table.email)
        .where(sql\`email_verified_at is not null or phone_verified_at is null\`),
// turystack:else
      // Only a proved address is held: one typed and never proved blocks nobody.
      schema
        .uniqueIndex('user_email_key')
        .on(table.email)
        .where(sql\`email_verified_at is not null\`),
// turystack:end
// turystack:end
// turystack:if email && !email_required
      schema
        .uniqueIndex('user_email_key')
        .on(table.email)
        .where(sql\`email is not null\`),
// turystack:end
// turystack:if phone_required
      schema.uniqueIndex('user_phone_key').on(table.phone),
// turystack:end
// turystack:if phone && !phone_required
      schema
        .uniqueIndex('user_phone_key')
        .on(table.phone)
        .where(sql\`phone is not null\`),
// turystack:end
    ],
  ),
// turystack:if sign_in_social
  iam_user_social_identity: schema.table(
    {
      user_social_identity_id: schema.id('usi'),
      user_id: schema.idRef('usr').notNull(),
      provider: schema.text({ enum: SOCIAL_PROVIDERS }).notNull(),
      provider_user_id: schema.text().notNull(),
      provider_email: schema.text(),
      last_used_at: schema.timestamp({ withTimezone: true }),
      created_at: writtenAt(schema),
      updated_at: writtenAt(schema),
      created_by: schema.text(),
      updated_by: schema.text(),
    },
    (table, tables) => [
      schema
        .foreignKey({
          columns: [table.user_id],
          foreignColumns: [tables.iam_user.user_id],
          name: 'user_social_identity_user_fk',
        })
        .onDelete('cascade'),
      schema
        .uniqueIndex('user_social_identity_provider_key')
        .on(table.provider, table.provider_user_id),
    ],
  ),
// turystack:end
  iam_otp: schema.table(
    {
      otp_id: schema.id('otp'),
      // Null when no account held the target: the request still counts in the limits.
      user_id: schema.idRef('usr'),
      purpose: schema.text({ enum: OTP_PURPOSES }).notNull(),
      channel: schema.text({ enum: OTP_CHANNELS }).notNull(),
      target: schema.text().notNull(),
      code_hash: schema.text().notNull(),
      attempts: schema.integer().notNull().default(0),
      expires_at: schema.timestamp({ withTimezone: true }).notNull(),
      consumed_at: schema.timestamp({ withTimezone: true }),
      created_at: writtenAt(schema),
      updated_at: writtenAt(schema),
    },
    (table, tables) => [
      schema
        .foreignKey({
          columns: [table.user_id],
          foreignColumns: [tables.iam_user.user_id],
          name: 'otp_user_fk',
        })
        .onDelete('cascade'),
      schema
        .index('otp_pending_idx')
        .on(table.user_id, table.purpose)
        .where(sql\`consumed_at is null\`),
      // The issue limit counts the codes of one purpose to one target in a window.
      schema
        .index('otp_issue_idx')
        .on(table.purpose, table.target, table.created_at),
    ],
  ),
  iam_session: schema.table(
    {
      session_id: schema.id('ses'),
      user_id: schema.idRef('usr').notNull(),
// turystack:if company
      organization_id: schema.idRef('org'),
// turystack:end
// turystack:if workspaces
      workspace_id: schema.idRef('wks'),
// turystack:end
      client: schema.text({ enum: SESSION_CLIENTS }).notNull(),
      method: schema.text({ enum: SESSION_METHODS }).notNull(),
      refresh_token_hash: schema.text().notNull(),
      previous_refresh_token_hash: schema.text(),
      user_agent: schema.text(),
      device: schema.text(),
      ip_address: schema.text(),
      location: schema.text(),
      revoke_reason: schema.text({ enum: SESSION_REVOKE_REASONS }),
      status: schema.text({ enum: SESSION_STATUSES }).notNull().default('active'),
      expires_at: schema.timestamp({ withTimezone: true }).notNull(),
      last_used_at: schema.timestamp({ withTimezone: true }).notNull().defaultNow(),
      revoked_at: schema.timestamp({ withTimezone: true }),
      created_at: writtenAt(schema),
      updated_at: writtenAt(schema),
      updated_by: schema.text(),
    },
    (table, tables) => [
      schema
        .foreignKey({
          columns: [table.user_id],
          foreignColumns: [tables.iam_user.user_id],
          name: 'session_user_fk',
        })
        .onDelete('cascade'),
// turystack:if company
      schema
        .foreignKey({
          columns: [table.organization_id],
          foreignColumns: [tables.iam_organization.organization_id],
          name: 'session_organization_fk',
        })
        .onDelete('restrict'),
// turystack:end
// turystack:if workspaces
      schema
        .foreignKey({
          columns: [table.workspace_id],
          foreignColumns: [tables.iam_workspace.workspace_id],
          name: 'session_workspace_fk',
        })
        .onDelete('restrict'),
// turystack:end
      schema.uniqueIndex('session_refresh_token_key').on(table.refresh_token_hash),
      schema
        .uniqueIndex('session_previous_refresh_token_key')
        .on(table.previous_refresh_token_hash)
        .where(sql\`previous_refresh_token_hash is not null\`),
// turystack:if workspaces
      schema.check(
        'session_workspace_in_organization',
        sql\`workspace_id is null or organization_id is not null\`,
      ),
// turystack:end
      schema.check(
        'session_revocation_whole',
        sql\`num_nonnulls(revoked_at, revoke_reason) in (0, 2)\`,
      ),
      schema.check(
        'session_revoked_status',
        sql\`(status = 'revoked') = (revoked_at is not null)\`,
      ),
      schema
        .index('session_active_idx')
        .on(table.user_id, table.last_used_at.desc())
        .where(sql\`status = 'active'\`),
      schema.index('session_device_idx').on(table.user_id, table.device),
    ],
  ),
// turystack:if company
  iam_organization: schema.table(
    {
      organization_id: schema.id('org'),
      kind: schema.text({ enum: ORGANIZATION_KINDS }).notNull(),
      name: schema.text().notNull(),
      slug: schema.text().notNull(),
// turystack:if workspaces
      workspace_mode: schema.text({ enum: WORKSPACE_MODES }).notNull().default('single'),
// turystack:end
      status: schema.text({ enum: ORGANIZATION_STATUSES }).notNull().default('active'),
      created_at: writtenAt(schema),
      updated_at: writtenAt(schema),
      deleted_at: schema.timestamp({ withTimezone: true }),
      created_by: schema.text(),
      updated_by: schema.text(),
      deleted_by: schema.text(),
    },
    (table) => [
      schema.uniqueIndex('organization_slug_key').on(table.slug),
      schema
        .index('organization_test_created_idx')
        .on(table.created_at)
        .where(sql\`is_test\`),
    ],
  ),
// turystack:end
// turystack:if workspaces
  iam_workspace: schema.table(
    {
      workspace_id: schema.id('wks'),
      organization_id: schema.idRef('org').notNull(),
      name: schema.text().notNull(),
      slug: schema.text().notNull(),
      is_default: schema.boolean().notNull().default(false),
      created_at: writtenAt(schema),
      updated_at: writtenAt(schema),
      deleted_at: schema.timestamp({ withTimezone: true }),
      created_by: schema.text(),
      updated_by: schema.text(),
      deleted_by: schema.text(),
    },
    (table, tables) => [
      schema
        .foreignKey({
          columns: [table.organization_id],
          foreignColumns: [tables.iam_organization.organization_id],
          name: 'workspace_organization_fk',
        })
        .onDelete('cascade'),
      schema
        .uniqueIndex('workspace_slug_key')
        .on(table.organization_id, table.slug),
      schema
        .uniqueIndex('workspace_default_key')
        .on(table.organization_id)
        .where(sql\`is_default\`),
    ],
  ),
// turystack:end
// turystack:if company
  iam_membership: schema.table(
    {
      membership_id: schema.id('mbr'),
      user_id: schema.idRef('usr').notNull(),
      organization_id: schema.idRef('org').notNull(),
// turystack:if workspaces
      workspace_id: schema.idRef('wks'),
// turystack:end
      role_id: schema.idRef('rol').notNull(),
      status: schema.text({ enum: MEMBERSHIP_STATUSES }).notNull().default('active'),
      created_at: writtenAt(schema),
      updated_at: writtenAt(schema),
      deleted_at: schema.timestamp({ withTimezone: true }),
      created_by: schema.text(),
      updated_by: schema.text(),
      deleted_by: schema.text(),
    },
    (table, tables) => [
      schema
        .foreignKey({
          columns: [table.user_id],
          foreignColumns: [tables.iam_user.user_id],
          name: 'membership_user_fk',
        })
        .onDelete('cascade'),
      schema
        .foreignKey({
          columns: [table.organization_id],
          foreignColumns: [tables.iam_organization.organization_id],
          name: 'membership_organization_fk',
        })
        .onDelete('cascade'),
// turystack:if workspaces
      schema
        .foreignKey({
          columns: [table.workspace_id],
          foreignColumns: [tables.iam_workspace.workspace_id],
          name: 'membership_workspace_fk',
        })
        .onDelete('cascade'),
// turystack:end
      schema
        .foreignKey({
          columns: [table.role_id],
          foreignColumns: [tables.iam_role.role_id],
          name: 'membership_role_fk',
        })
        .onDelete('restrict'),
// turystack:if workspaces
      // NULLS NOT DISTINCT, spelled as two partial indexes so it holds on
      // every Postgres the project may run: a null workspace is one scope.
      // Over live rows only, so a removed member can be invited back.
      schema
        .uniqueIndex('membership_organization_scope_key')
        .on(table.user_id, table.organization_id)
        .where(sql\`workspace_id is null and deleted_at is null\`),
      schema
        .uniqueIndex('membership_workspace_scope_key')
        .on(table.user_id, table.organization_id, table.workspace_id)
        .where(sql\`workspace_id is not null and deleted_at is null\`),
// turystack:else
      // Over live rows only, so a removed member can be invited back.
      schema
        .uniqueIndex('membership_organization_key')
        .on(table.user_id, table.organization_id)
        .where(sql\`deleted_at is null\`),
// turystack:end
    ],
  ),
// turystack:else
  // The role belongs to the person: one for each audience they act in.
  iam_user_role: schema.table(
    {
      user_role_id: schema.id('uro'),
      user_id: schema.idRef('usr').notNull(),
      role_id: schema.idRef('rol').notNull(),
      audience: schema.text({ enum: ROLE_AUDIENCES }).notNull(),
      created_at: writtenAt(schema),
      updated_at: writtenAt(schema),
      deleted_at: schema.timestamp({ withTimezone: true }),
      created_by: schema.text(),
      updated_by: schema.text(),
      deleted_by: schema.text(),
    },
    (table, tables) => [
      schema
        .foreignKey({
          columns: [table.user_id],
          foreignColumns: [tables.iam_user.user_id],
          name: 'user_role_user_fk',
        })
        .onDelete('cascade'),
      schema
        .foreignKey({
          columns: [table.role_id],
          foreignColumns: [tables.iam_role.role_id],
          name: 'user_role_role_fk',
        })
        .onDelete('restrict'),
      // Over live rows only, so who left the team can be invited back.
      schema
        .uniqueIndex('user_role_audience_key')
        .on(table.user_id, table.audience)
        .where(sql\`deleted_at is null\`),
      schema.index('user_role_role_idx').on(table.role_id),
    ],
  ),
// turystack:end
  iam_invitation: schema.table(
    {
      invitation_id: schema.id('ivt'),
// turystack:if company
      organization_id: schema.idRef('org').notNull(),
// turystack:end
// turystack:if workspaces
      workspace_id: schema.idRef('wks'),
// turystack:end
      role_id: schema.idRef('rol').notNull(),
      user_id: schema.idRef('usr'),
// turystack:if invite_to_email && !invite_to_phone
      email: schema.text().notNull(),
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
      phone: schema.text().notNull(),
// turystack:end
// turystack:if invite_to_email && invite_to_phone
      email: schema.text(),
      phone: schema.text(),
// turystack:end
      token_hash: schema.text().notNull(),
// turystack:if invite_proof && invite_to_email
      email_proof_hash: schema.text(),
// turystack:end
// turystack:if invite_proof && invite_to_phone
      phone_proof_hash: schema.text(),
// turystack:end
      status: schema.text({ enum: INVITATION_STATUSES }).notNull().default('pending'),
      expires_at: schema.timestamp({ withTimezone: true }).notNull(),
      accepted_at: schema.timestamp({ withTimezone: true }),
      revoked_at: schema.timestamp({ withTimezone: true }),
      created_at: writtenAt(schema),
      updated_at: writtenAt(schema),
      deleted_at: schema.timestamp({ withTimezone: true }),
      created_by: schema.text(),
      updated_by: schema.text(),
      deleted_by: schema.text(),
    },
    (table, tables) => [
// turystack:if company
      schema
        .foreignKey({
          columns: [table.organization_id],
          foreignColumns: [tables.iam_organization.organization_id],
          name: 'invitation_organization_fk',
        })
        .onDelete('cascade'),
// turystack:end
// turystack:if workspaces
      schema
        .foreignKey({
          columns: [table.workspace_id],
          foreignColumns: [tables.iam_workspace.workspace_id],
          name: 'invitation_workspace_fk',
        })
        .onDelete('cascade'),
// turystack:end
      schema
        .foreignKey({
          columns: [table.role_id],
          foreignColumns: [tables.iam_role.role_id],
          name: 'invitation_role_fk',
        })
        .onDelete('restrict'),
      schema
        .foreignKey({
          columns: [table.user_id],
          foreignColumns: [tables.iam_user.user_id],
          name: 'invitation_user_fk',
        })
        .onDelete('restrict'),
// turystack:if invite_to_email
      schema
        .uniqueIndex('invitation_pending_key')
// turystack:if company
        .on(table.organization_id, table.email)
// turystack:else
        .on(table.email)
// turystack:end
        .where(sql\`status = 'pending'\`),
// turystack:end
// turystack:if invite_to_phone
      schema
        .uniqueIndex('invitation_pending_phone_key')
// turystack:if company
        .on(table.organization_id, table.phone)
// turystack:else
        .on(table.phone)
// turystack:end
        .where(sql\`status = 'pending'\`),
// turystack:end
      schema.uniqueIndex('invitation_token_key').on(table.token_hash),
    ],
  ),
  iam_role: schema.table(
    {
      role_id: schema.id('rol'),
// turystack:if company
      organization_id: schema.idRef('org'),
      kind: schema.text({ enum: ROLE_KINDS }).notNull(),
// turystack:else
      audience: schema.text({ enum: ROLE_AUDIENCES }).notNull(),
// turystack:end
      key: schema.text().notNull(),
// turystack:if localized_content
      name: schema.i18nText(CONTENT_LOCALES).notNull(),
      description: schema.i18nText(CONTENT_LOCALES, { queryable: false }),
// turystack:else
      name: schema.text().notNull(),
      description: schema.text(),
// turystack:end
      created_at: writtenAt(schema),
      updated_at: writtenAt(schema),
      deleted_at: schema.timestamp({ withTimezone: true }),
      created_by: schema.text(),
      updated_by: schema.text(),
      deleted_by: schema.text(),
    },
// turystack:if company
    (table, tables) => [
      schema
        .foreignKey({
          columns: [table.organization_id],
          foreignColumns: [tables.iam_organization.organization_id],
          name: 'role_organization_fk',
        })
        .onDelete('cascade'),
      // NULLS NOT DISTINCT, as two partial indexes: the roles no
      // organization owns share one namespace.
      schema
        .uniqueIndex('role_shared_key')
        .on(table.key)
        .where(sql\`organization_id is null\`),
      schema
        .uniqueIndex('role_organization_key')
        .on(table.organization_id, table.key)
        .where(sql\`organization_id is not null\`),
    ],
// turystack:else
    (table) => [
      schema.uniqueIndex('role_key').on(table.key),
    ],
// turystack:end
  ),
  iam_permission: schema.table(
    {
      permission_id: schema.id('prm'),
      key: schema.text().notNull(),
      audience: schema.text({ enum: AUDIENCES }).notNull(),
      description: schema.text().notNull(),
      created_at: writtenAt(schema),
      updated_at: writtenAt(schema),
    },
    (table) => [
      schema.uniqueIndex('permission_key').on(table.key),
    ],
  ),
  iam_role_permission: schema.table(
    {
      role_permission_id: schema.id('rlp'),
      role_id: schema.idRef('rol').notNull(),
      permission_id: schema.idRef('prm').notNull(),
      created_at: writtenAt(schema),
      updated_at: writtenAt(schema),
      created_by: schema.text(),
      updated_by: schema.text(),
    },
    (table, tables) => [
      schema
        .foreignKey({
          columns: [table.role_id],
          foreignColumns: [tables.iam_role.role_id],
          name: 'role_permission_role_fk',
        })
        .onDelete('cascade'),
      schema
        .foreignKey({
          columns: [table.permission_id],
          foreignColumns: [tables.iam_permission.permission_id],
          name: 'role_permission_permission_fk',
        })
        .onDelete('restrict'),
      schema
        .uniqueIndex('role_permission_key')
        .on(table.role_id, table.permission_id),
    ],
  ),
}))

export const iamRelations = defineRelations((tables, { relations }) => ({
  invitationRelations: relations(tables.iam_invitation, ({ one }) => ({
// turystack:if company
    organization: one(tables.iam_organization, {
      fields: [tables.iam_invitation.organization_id],
      references: [tables.iam_organization.organization_id],
    }),
// turystack:end
    role: one(tables.iam_role, {
      fields: [tables.iam_invitation.role_id],
      references: [tables.iam_role.role_id],
    }),
    user: one(tables.iam_user, {
      fields: [tables.iam_invitation.user_id],
      references: [tables.iam_user.user_id],
    }),
// turystack:if workspaces
    workspace: one(tables.iam_workspace, {
      fields: [tables.iam_invitation.workspace_id],
      references: [tables.iam_workspace.workspace_id],
    }),
// turystack:end
  })),
// turystack:if company
  membershipRelations: relations(tables.iam_membership, ({ one }) => ({
    organization: one(tables.iam_organization, {
      fields: [tables.iam_membership.organization_id],
      references: [tables.iam_organization.organization_id],
    }),
    role: one(tables.iam_role, {
      fields: [tables.iam_membership.role_id],
      references: [tables.iam_role.role_id],
    }),
    user: one(tables.iam_user, {
      fields: [tables.iam_membership.user_id],
      references: [tables.iam_user.user_id],
    }),
// turystack:if workspaces
    workspace: one(tables.iam_workspace, {
      fields: [tables.iam_membership.workspace_id],
      references: [tables.iam_workspace.workspace_id],
    }),
// turystack:end
  })),
  organizationRelations: relations(tables.iam_organization, ({ many }) => ({
    invitations: many(tables.iam_invitation),
    memberships: many(tables.iam_membership),
    roles: many(tables.iam_role),
    sessions: many(tables.iam_session),
// turystack:if workspaces
    workspaces: many(tables.iam_workspace),
// turystack:end
  })),
// turystack:end
  otpRelations: relations(tables.iam_otp, ({ one }) => ({
    user: one(tables.iam_user, {
      fields: [tables.iam_otp.user_id],
      references: [tables.iam_user.user_id],
    }),
  })),
  permissionRelations: relations(tables.iam_permission, ({ many }) => ({
    role_permissions: many(tables.iam_role_permission),
  })),
  rolePermissionRelations: relations(tables.iam_role_permission, ({ one }) => ({
    permission: one(tables.iam_permission, {
      fields: [tables.iam_role_permission.permission_id],
      references: [tables.iam_permission.permission_id],
    }),
    role: one(tables.iam_role, {
      fields: [tables.iam_role_permission.role_id],
      references: [tables.iam_role.role_id],
    }),
  })),
// turystack:if company
  roleRelations: relations(tables.iam_role, ({ many, one }) => ({
// turystack:else
  roleRelations: relations(tables.iam_role, ({ many }) => ({
// turystack:end
    invitations: many(tables.iam_invitation),
// turystack:if company
    memberships: many(tables.iam_membership),
    organization: one(tables.iam_organization, {
      fields: [tables.iam_role.organization_id],
      references: [tables.iam_organization.organization_id],
    }),
// turystack:end
    role_permissions: many(tables.iam_role_permission),
// turystack:if !company
    user_roles: many(tables.iam_user_role),
// turystack:end
  })),
  sessionRelations: relations(tables.iam_session, ({ one }) => ({
// turystack:if company
    organization: one(tables.iam_organization, {
      fields: [tables.iam_session.organization_id],
      references: [tables.iam_organization.organization_id],
    }),
// turystack:end
    user: one(tables.iam_user, {
      fields: [tables.iam_session.user_id],
      references: [tables.iam_user.user_id],
    }),
// turystack:if workspaces
    workspace: one(tables.iam_workspace, {
      fields: [tables.iam_session.workspace_id],
      references: [tables.iam_workspace.workspace_id],
    }),
// turystack:end
  })),
  userRelations: relations(tables.iam_user, ({ many }) => ({
// turystack:if company
    memberships: many(tables.iam_membership),
// turystack:end
    otps: many(tables.iam_otp),
// turystack:if !company
    user_roles: many(tables.iam_user_role),
// turystack:end
    sessions: many(tables.iam_session),
// turystack:if sign_in_social
    social_identities: many(tables.iam_user_social_identity),
// turystack:end
  })),
// turystack:if !company
  userRoleRelations: relations(tables.iam_user_role, ({ one }) => ({
    role: one(tables.iam_role, {
      fields: [tables.iam_user_role.role_id],
      references: [tables.iam_role.role_id],
    }),
    user: one(tables.iam_user, {
      fields: [tables.iam_user_role.user_id],
      references: [tables.iam_user.user_id],
    }),
  })),
// turystack:end
// turystack:if sign_in_social
  userSocialIdentityRelations: relations(
    tables.iam_user_social_identity,
    ({ one }) => ({
      user: one(tables.iam_user, {
        fields: [tables.iam_user_social_identity.user_id],
        references: [tables.iam_user.user_id],
      }),
    }),
  ),
// turystack:end
// turystack:if workspaces
  workspaceRelations: relations(tables.iam_workspace, ({ many, one }) => ({
    invitations: many(tables.iam_invitation),
    memberships: many(tables.iam_membership),
    sessions: many(tables.iam_session),
    organization: one(tables.iam_organization, {
      fields: [tables.iam_workspace.organization_id],
      references: [tables.iam_organization.organization_id],
    }),
  })),
// turystack:end
}))
`,
    'src/schema/platform.ts': `import { defineDatabaseSchema } from '@turystack/nestjs-database'
import { eventOutboxTables } from '@turystack/nestjs-events/outbox'
import { notificationTables } from '@turystack/nestjs-notifications/postgresql'
import { oauthStoreTables } from '@turystack/nestjs-oauth/postgresql'
import { testAudienceTables } from '@turystack/nestjs-testing/postgresql'

/** The tables the libraries own: each one declares its own columns. */
export const platformTables = defineDatabaseSchema((schema) => ({
  // The test audience's ledger: which runs exist, and which rows each is
  // answerable for. The run id lives here and nowhere else; the cleanup finds
  // what the product created by its owner.
  ...testAudienceTables(schema),
  // The sign-ins in progress, shared by every API task: an authorization
  // waiting for the sign-in, a code waiting for the exchange.
  ...oauthStoreTables(schema),
  // The events published inside a transaction, written with the write they
  // announce; the workers stack's relay resends what a crash left unsent.
  ...eventOutboxTables(schema),
  ...notificationTables(schema),
}))
`,
    'src/schema/relations.test.ts': `import { describe, expect, it } from 'vitest'

import { defineRelations } from './relations.js'

describe('defineRelations', () => {
  it('hands the resolver back as it was written', () => {
    const resolver = () => ({})

    expect(defineRelations(resolver)).toBe(resolver)
  })
})
`,
    'src/schema/relations.ts': `import type {
  defineDatabaseRelations,
  MaterializeSchema,
  RelationsHelpers,
} from '@turystack/nestjs-database'

import type { databaseSchema } from './database.js'

type DatabaseTables = MaterializeSchema<ReturnType<typeof databaseSchema>>

type DatabaseRelations = ReturnType<
  Parameters<typeof defineDatabaseRelations>[1]
>

/** The relations of one domain, which reach the tables of all of them. */
export function defineRelations<TRelations extends DatabaseRelations>(
  resolver: (tables: DatabaseTables, helpers: RelationsHelpers) => TRelations,
) {
  return resolver
}
`,
    'tsconfig.build.json': renderPackageBuildTsconfig(),
    'tsconfig.json': renderPackageTsconfig(),
    'vitest.config.ts': `import { backend } from '@turystack/backend-config/vitest'

export default backend({
  include: [
    'src/**/*.test.ts',
  ],
})
`,
  }

  return resolveTree(files, context.features)
}
