// turystack-proof:pattern-data — this file emits a repository as source text.

/**
 * The `amazon/dynamodb-local` tag: the one `docker-compose.yml` runs and the
 * one `pipeline/pipeline.ts` declares, so the database cases meet the same
 * emulator on a laptop and in CI.
 */
export const DYNAMODB_TAG = '2.5.2'

/** The service's name, in the compose file and in the pipeline's `services`. */
export const DYNAMODB_SERVICE = 'dynamodb'

/**
 * The region the AWS SDK asks for. DynamoDB local answers in any; the
 * pipeline sets this one beside `DYNAMODB_ENDPOINT`.
 */
export const DYNAMODB_REGION = 'us-east-1'

/** The title of the env section `add dynamodb` appends. */
export const DYNAMODB_ENV_TITLE =
  'DynamoDB — the local emulator in docker-compose.yml'

/**
 * The host port: the repository's instance number plus two, beside Postgres
 * (the instance itself; Floci plus one, `add redis` plus three, Floci's
 * console plus four), so two repositories on one machine never share it.
 */
export function dynamodbPort(instance: number): number {
  return instance + 2
}

/**
 * The compose service, indented for its place under `services:`, with the
 * blank line that separates it from the next one. In memory: every start is
 * an empty region, so a failure is about the code and never about what the
 * last run left behind.
 */
export function renderComposeService(instance: number): string {
  return [
    "  # The DynamoDB a domain's database cases run a Dynamo table's repository on.",
    '  # In memory: every start is an empty region, so a failure is about the code',
    '  # and never about what the last run left behind.',
    `  ${DYNAMODB_SERVICE}:`,
    `    image: amazon/dynamodb-local:${DYNAMODB_TAG}`,
    '    restart: unless-stopped',
    "    command: ['-jar', 'DynamoDBLocal.jar', '-inMemory', '-sharedDb']",
    '    ports:',
    `      - '${dynamodbPort(instance)}:8000'`,
    '',
  ].join('\n')
}

/** Whether `services:` of a compose file already has a `dynamodb` entry. */
export function composeDeclaresService(compose: string): boolean {
  return new RegExp(`^  ${DYNAMODB_SERVICE}:[ \\t]*$`, 'mu').test(compose)
}

/**
 * The repository's instance number: the suffix of the compose project
 * (`name: acme-48213`) `create` wrote, or the `DATABASE_PORT` of an env file
 * when the compose name was changed.
 */
export function readInstance(
  compose: string,
  env: string | undefined,
): number | undefined {
  const fromCompose = /^name:[ \t]*\S*-(\d{5})[ \t]*$/mu.exec(compose)?.[1]
  const fromEnv = env
    ? /^DATABASE_PORT=(\d{5})[ \t]*$/mu.exec(env)?.[1]
    : undefined
  const found = fromCompose ?? fromEnv

  return found ? Number(found) : undefined
}

/** The env lines `add dynamodb` writes, by key. */
export function dynamodbEnv(instance: number): Record<string, string> {
  return {
    AWS_REGION: DYNAMODB_REGION,
    DYNAMODB_ENDPOINT: `http://localhost:${dynamodbPort(instance)}`,
  }
}

const RULE =
  '# -----------------------------------------------------------------------------'

/**
 * `source` with the section appended, holding only the keys it does not set
 * yet — or `undefined` when it sets them all. A key already there keeps the
 * value the person gave it.
 */
export function withDynamodbEnv(
  source: string,
  instance: number,
): string | undefined {
  const missing = Object.entries(dynamodbEnv(instance)).filter(
    ([key]) => !new RegExp(`^${key}=`, 'mu').test(source),
  )

  if (missing.length === 0) {
    return undefined
  }

  const section = [
    RULE,
    `# ${DYNAMODB_ENV_TITLE}`,
    RULE,
    '# The adapter of @turystack/nestjs-database reaches it here; the SDK asks',
    '# for a region, which DynamoDB local ignores.',
    ...missing.map(([key, value]) => `${key}=${value}`),
    '',
  ].join('\n')

  if (source.length === 0) {
    return section
  }

  const separator = source.endsWith('\n\n')
    ? ''
    : source.endsWith('\n')
      ? '\n'
      : '\n\n'

  return `${source}${separator}${section}`
}
