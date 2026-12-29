import { describe, expect, it } from 'vitest'

import { databaseSchemaOf } from '../../../workspace/database-schema.js'
import { WORKERS_PACKAGE } from '../dependencies.js'
import { featuresOf } from '../questions/features.js'
import {
  EVENT_OUTBOX_TABLES,
  generateDatabaseFiles,
  iamTablesOf,
  NOTIFICATION_TABLES,
  TEST_AUDIENCE_TABLES,
} from './database.js'

// The fullest shape: every table, route and permission the model has.
const WORKSPACES = featuresOf({
  invite_scope: 'workspaces',
  tenancy: 'workspaces',
})

const files = generateDatabaseFiles({
  baseLocale: 'en',
  databaseName: 'acme',
  dependencies: {},
  devDependencies: {},
  features: WORKSPACES,
  project: 'acme',
  scope: '@acme',
})

/**
 * The two files that have to agree about the tables.
 *
 * `schema/<domain>.ts` declares them; `database.migration.ts` has to export
 * each one at the **top level**, because that is all drizzle-kit looks at. A
 * table reachable only through the `tables` object is a table it never
 * migrates, and it says so in the least alarming way available: `0 tables`, no
 * SQL written, exit code zero.
 *
 * That is exactly how the scaffold shipped for months.
 */
describe('the IAM schema', () => {
  it('declares every table the migration entry exports', () => {
    const schema = databaseSchemaOf(files)
    const declared = [
      ...schema.matchAll(/^ {2}(\w+): schema\.table\(/gmu),
    ].map((match) => match[1])

    expect(declared.sort()).toEqual(
      [
        ...iamTablesOf(WORKSPACES),
        'audit_event',
      ].sort(),
    )
  })

  it('spreads the tables of the test audience, exported for drizzle-kit, with none written by hand', () => {
    const schema = databaseSchemaOf(files)
    const migration = files['src/database.migration.ts'] ?? ''

    expect(schema).toContain('...testAudienceTables(schema),')

    for (const table of TEST_AUDIENCE_TABLES) {
      expect(migration).toContain(table)
      expect(schema).not.toContain(`${table}: schema.table(`)
    }
  })

  it('spreads the transactional outbox of nestjs-events, exported for drizzle-kit, with no table written by hand', () => {
    const schema = databaseSchemaOf(files)
    const migration = files['src/database.migration.ts'] ?? ''

    expect(schema).toContain(
      "import { eventOutboxTables } from '@turystack/nestjs-events/outbox'",
    )
    expect(schema).toContain(
      '  ...eventOutboxTables(schema),\n  ...notificationTables(schema),\n}))',
    )
    expect(schema).not.toMatch(/outbox_event: schema\.table/)
    for (const table of EVENT_OUTBOX_TABLES) {
      expect(migration).toContain(` = tables.${table}\n`)
    }
  })

  it('spreads the tables of nestjs-notifications, exported for drizzle-kit', () => {
    const migration = files['src/database.migration.ts'] ?? ''

    expect(databaseSchemaOf(files)).toContain(
      "import { notificationTables } from '@turystack/nestjs-notifications/postgresql'",
    )
    for (const table of NOTIFICATION_TABLES) {
      expect(migration).toContain(` = tables.${table}\n`)
    }
  })

  it('gives the workers the idempotency library and the DynamoDB client their consumers deduplicate with', () => {
    expect(WORKERS_PACKAGE.turystack).toContain('@turystack/nestjs-idempotency')
    expect(WORKERS_PACKAGE.dependencies).toHaveProperty(
      '@aws-sdk/client-dynamodb',
    )
  })

  it('exports every table at the top level, where drizzle-kit can see it', () => {
    const migration = files['src/database.migration.ts'] ?? ''

    for (const table of [
      ...iamTablesOf(WORKSPACES),
      ...TEST_AUDIENCE_TABLES,
    ]) {
      expect(migration).toContain(` = tables.${table}\n`)
    }
  })

  it('gives every table the audit and lifetime columns the model requires', () => {
    const schema = databaseSchemaOf(files)

    // `otp` and `permission` are the two the model exempts from audit, and
    // `permission`, `otp`, `user_social_identity` and `role_permission` from
    // soft delete — each with the reason written beside it in
    // `10-model-iam.md`.
    expect(schema.match(/created_at: writtenAt\(schema\)/gu)).toHaveLength(
      iamTablesOf(WORKSPACES).length + 1,
    )
    expect(schema.match(/deleted_at: schema\.timestamp/gu)).toHaveLength(6)
    expect(schema.match(/created_by: schema\.text\(\)/gu)).toHaveLength(8)
  })

  it('scopes every uniqueness rule that the model scopes', () => {
    const schema = databaseSchemaOf(files)

    // A global unique on a tenant-scoped column would let one customer take a
    // name away from every other.
    expect(schema).toContain('.on(table.organization_id, table.slug)')
    expect(schema).toContain(
      '.on(table.user_id, table.organization_id, table.workspace_id)',
    )
  })

  it('writes the partial indexes, which is the half a plain unique cannot express', () => {
    const schema = databaseSchemaOf(files)

    expect(schema).toContain('phone is not null')
    expect(schema).toContain('consumed_at is null')
    expect(schema).toContain("status = 'pending'")
    expect(schema).toContain('is_default')
  })

  /**
   * `nulls not distinct` as two partial uniques, which every Postgres reads:
   * a null workspace is one scope, and roles no organization owns share one
   * namespace. A membership's are over live rows, so a removed person can be
   * invited back.
   */
  it('makes a null scope one scope, the way the model says', () => {
    const schema = databaseSchemaOf(files)

    expect(schema).toContain('workspace_id is null and deleted_at is null')
    expect(schema).toContain('workspace_id is not null and deleted_at is null')
    expect(schema).toContain("uniqueIndex('role_shared_key')")
    expect(schema).toContain('organization_id is not null')
  })

  it('keeps one session per sign-in, its refresh token findable by hash (IAM-22)', () => {
    const schema = databaseSchemaOf(files)

    expect(schema).toContain("uniqueIndex('session_refresh_token_key')")
    expect(schema).toContain('previous_refresh_token_hash is not null')
    expect(schema).toContain(
      'num_nonnulls(revoked_at, revoke_reason) in (0, 2)',
    )
    expect(schema).toContain("(status = 'revoked') = (revoked_at is not null)")
  })

  it('points every foreign key at a table the schema declares', () => {
    const schema = databaseSchemaOf(files)
    const targets = [
      ...schema.matchAll(/foreignColumns: \[tables\.(\w+)\.(\w+)\]/gu),
    ]

    // The session's three keys joined the fourteen of the rest (IAM-22), and the history's four.
    expect(targets.length).toBe(21)

    for (const [, table, column] of targets) {
      expect(iamTablesOf(WORKSPACES)).toContain(table)
      // A wrong column name here is not a compile error — the schema map is
      // loosely typed on purpose — so it fails at `drizzle-kit generate`.
      // Catching it one layer earlier costs one assertion.
      expect(schema).toContain(`      ${column}: schema.`)
    }
  })

  it('keys every table by a prefixed id, and every foreign key by the prefix of the table it names', () => {
    const schema = databaseSchemaOf(files)
    const owned = Object.fromEntries(
      [
        ...schema.matchAll(
          /^ {2}(\w+): schema\.table\(\n {4}\{\n {6}(\w+): schema\.id\('([a-z]{2,4})'\),$/gmu,
        ),
      ].map(([, table, column, prefix]) => [
        table,
        `${column}:${prefix}`,
      ]),
    )

    expect(owned).toEqual({
      audit_event: 'audit_event_id:aud',
      iam_invitation: 'invitation_id:ivt',
      iam_membership: 'membership_id:mbr',
      iam_organization: 'organization_id:org',
      iam_otp: 'otp_id:otp',
      iam_permission: 'permission_id:prm',
      iam_role: 'role_id:rol',
      iam_role_permission: 'role_permission_id:rlp',
      iam_session: 'session_id:ses',
      iam_user: 'user_id:usr',
      iam_user_social_identity: 'user_social_identity_id:usi',
      iam_workspace: 'workspace_id:wks',
    })
    expect(schema).not.toMatch(/schema\.uuid\(/u)

    const prefixOf: Record<string, string | undefined> = Object.fromEntries(
      Object.values(owned).map((entry) => entry.split(':')),
    )
    const references = [
      ...schema.matchAll(/^ {6}(\w+_id): schema\.idRef\('([a-z]{2,4})'\)/gmu),
    ]

    expect(references.length).toBe(21)
    // The one key named by the part its person plays.
    prefixOf.actor_user_id = prefixOf.user_id

    for (const [, column, prefix] of references) {
      expect(`${column}:${prefixOf[column as string]}`).toBe(
        `${column}:${prefix}`,
      )
    }
    // The audit actor is whoever wrote the row, not a key into a table.
    expect(schema).toContain('      created_by: schema.text(),')
    expect(schema).not.toMatch(/_by: schema\.idRef\(/u)
  })

  it('restricts rather than cascades where deleting would strip access', () => {
    const schema = databaseSchemaOf(files)

    // A role in use cannot be deleted: the product has to say what happens to
    // the memberships holding it first.
    expect(schema).toMatch(
      /name: 'membership_role_fk',\n\s+\}\)\n\s+\.onDelete\('restrict'\)/u,
    )
    // A session keeps the organization and the workspace it acted in: a
    // session is kept indefinitely, so neither is deleted from under it. The
    // history keeps its four the same way.
    expect(schema.match(/\.onDelete\('restrict'\)/gu)).toHaveLength(10)
    expect(schema.match(/\.onDelete\('cascade'\)/gu)).toHaveLength(11)
  })

  /** TAB-17: the schema builder adds is_test to every table; a declaration is refused. */
  it('declares no is_test, and lets the sweeper find the old test tenants by index', () => {
    const schema = databaseSchemaOf(files)

    expect(schema).not.toContain('is_test: schema.')
    expect(schema).toContain(".index('organization_test_created_idx')")
    expect(schema).toContain('.where(sql`is_test`)')
  })

  it('carries the same casing in the migration config as the runtime client', () => {
    // drizzle-kit names the columns in the migration; the client names them in
    // the query. The two disagreeing is a table nobody can read from.
    expect(files['drizzle.config.ts']).toContain("casing: 'snake_case'")
  })

  it('migrates the DATABASE_URL the environment injects, the .env filling in only what is unset', () => {
    const drizzleConfig = files['drizzle.config.ts'] ?? ''

    // Reading dotenv's `parsed` ignored the variable a CI job or a migration
    // task injected; readEnvironment merges the file under the environment,
    // as ConfigModule does for the API.
    expect(drizzleConfig).toContain(
      "import { envSchema, readEnvironment } from '@turystack/nestjs-config/env'",
    )
    expect(drizzleConfig).toContain("envFilePath: '../../.env',")
    expect(drizzleConfig).toContain(
      "schema: envSchema('DATABASE_URL', 'DATABASE_DIRECT_URL'),",
    )
    expect(drizzleConfig).not.toContain('dotenv')
    expect(drizzleConfig).not.toContain('process.env')
  })

  /**
   * `turystack-modeling-pattern` › `10-model-iam.md` lists every column, and the CLI
   * generates it literally: PK → FKs → fields → booleans → status → every
   * `*_at` (the domain's own first, then the base ones) → audit.
   */
  it.each([
    [
      'iam_user',
      'user_id name avatar_url email phone password_hash time_zone locale failed_sign_in_attempts email_verified_at phone_verified_at password_changed_at last_signed_in_at sign_in_unlocks_at created_at updated_at deleted_at created_by updated_by deleted_by',
    ],
    [
      'iam_otp',
      'otp_id user_id purpose channel target code_hash attempts expires_at consumed_at created_at updated_at',
    ],
    [
      'iam_invitation',
      'invitation_id organization_id workspace_id role_id user_id email token_hash status expires_at accepted_at revoked_at created_at updated_at deleted_at created_by updated_by deleted_by',
    ],
  ])('orders the %s columns as the model does', (table, columns) => {
    const schema = databaseSchemaOf(files)
    const body = schema.slice(
      schema.indexOf(`  ${table}: schema.table(`),
      schema.indexOf('    (table', schema.indexOf(`  ${table}: schema.table(`)),
    )

    expect(
      [
        ...body.matchAll(/^ {6}(\w+): (?:schema\.|writtenAt\()/gmu),
      ].map((match) => match[1]),
    ).toEqual(columns.split(' '))
  })
})

describe('the closed sets of the IAM columns (TAB-4)', () => {
  const enums = files['src/schema/iam.enums.ts'] ?? ''
  const schema = databaseSchemaOf(files)

  it('declares each list once, and types the column by it', () => {
    expect(enums).toContain(
      "export const OTP_CHANNELS = [\n  'email',\n] as const",
    )
    expect(schema).toContain(
      'purpose: schema.text({ enum: OTP_PURPOSES }).notNull(),',
    )
    expect(files['src/index.ts']).toContain(
      "export * from './schema/iam.enums.js'",
    )
  })

  it('lets add audience append a client, which makes it an audience too', () => {
    expect(enums).toContain(
      "  'backoffice',\n  // turystack:audience-enum\n] as const",
    )
    expect(enums).toContain("  'auth',\n  ...SESSION_CLIENTS,\n] as const")
  })

  it('indexes the issue limit of a code by purpose, target and instant (IAM-24)', () => {
    expect(schema).toContain(".index('otp_issue_idx')")
    expect(schema).toContain(
      '.on(table.purpose, table.target, table.created_at)',
    )
  })
})

describe('the migrations', () => {
  const withRedis = generateDatabaseFiles({
    baseLocale: 'en',
    databaseName: 'acme',
    dependencies: {},
    devDependencies: {},
    features: featuresOf({
      idempotency_store: 'redis',
    }),
    project: 'acme',
    scope: '@acme',
  })

  it('has a command for each database, and one definition of the DynamoDB tables', () => {
    const { scripts } = JSON.parse(files['package.json'] ?? '')
    const config = files['dynamodb.config.ts'] ?? ''

    expect(scripts['database:migrate:postgres']).toBe(
      'turystack-database postgres',
    )
    expect(scripts['database:migrate:dynamodb']).toBe(
      'turystack-database dynamodb',
    )
    expect(config).toContain('tablePrefix: `${STAGE}-acme-`,')
    expect(config).toContain('  tables: [\n    IDEMPOTENCY_TABLE,\n  ],')
  })

  it('leaves no word of DynamoDB in a project whose keys live in Redis', () => {
    expect(withRedis['dynamodb.config.ts']).toBeUndefined()
    expect(withRedis['package.json']).not.toContain('dynamodb')
    expect(withRedis['README.md']).not.toMatch(/dynamodb/iu)
  })
})
