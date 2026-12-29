#!/usr/bin/env node

import { createRequire } from 'node:module'
import process from 'node:process'

import { log } from '@clack/prompts'

import {
  AddAudiencePromptCancelledError,
  completeAddAudienceOptions,
  parseAddAudienceArgs,
  runAddAudience,
} from './commands/add/audience/index.js'
import {
  AddDomainPromptCancelledError,
  completeAddDomainOptions,
  parseAddDomainArgs,
  runAddDomain,
} from './commands/add/domain/index.js'
import {
  parseAddDynamodbArgs,
  runAddDynamodb,
} from './commands/add/dynamodb/index.js'
import { parseAddFlowArgs, runAddFlow } from './commands/add/flow/index.js'
import { parseAddRedisArgs, runAddRedis } from './commands/add/redis/index.js'
import {
  AddSearchIndexPromptCancelledError,
  completeAddSearchIndexOptions,
  parseAddSearchIndexArgs,
  runAddSearchIndex,
} from './commands/add/search-index/index.js'
import {
  CreatePromptCancelledError,
  completeCreateOptions,
  parseCreateArgs,
  runCreateWorkspace,
} from './commands/create/index.js'
import {
  completeSkillsOptions,
  parseSkillsArgs,
  runSkills,
  SkillsPromptCancelledError,
} from './commands/skills/index.js'
import { workspaceScope } from './workspace/names.js'
import { assertSupportedNode } from './workspace/node.js'
import { readWorkspaceName, requireWorkspaceRoot } from './workspace/root.js'

/**
 * Read from the manifest rather than written here.
 *
 * A hand-kept copy answers `--version` with whatever it said when someone last
 * remembered it — this one said `0.0.1` while the package was on its second
 * major, which is the kind of wrong that only shows up in a bug report.
 */
const VERSION = (
  createRequire(import.meta.url)('../package.json') as {
    version: string
  }
).version

const HELP = `@turystack/cli

Turystack builds monorepos, and only monorepos.

Usage:
  turystack create [name] [options]        a repository that already signs people in
  turystack add audience <name> [options]  an API surface and the app that consumes it
  turystack add domain <name> [options]    a domain package — @<project>/<name>
  turystack add flow <context>/<operation> --calls <list> [options]
                                           an action that crosses domains — @<project>/orchestration
  turystack add search-index <domain> <name> [options]
                                           a search index on a domain's table
  turystack add dynamodb [options]         DynamoDB local, for a table on the DynamoDB adapter
  turystack add redis [options]            Valkey (Redis) local, for nestjs-cache, lock, idempotency and rate-limit
  turystack skills [options]

What \`create\` produces:
  apps/api          the API — auth, console, backoffice — and the OAuth server
  apps/auth         the sign-in application — every auth screen in the repository
  apps/console      the organization's app, scoped to one organization
  apps/backoffice   the operator's app, across every organization
  apps/customer     the end user's app, when asked for — only its folder for now
  blueprint         the project's docs, board and design, behind an access code
  apps/workers      the Lambda handlers — the one that delivers every notification, behind the bus
  domains/iam       the person, the organizations they act for, and their roles
  packages/         database · events · theme · web-ui · mobile-ui · oauth-clients
  pipeline/         pipeline.ts — what CI runs; .github/workflows is generated from it
  infra/            infra.ts — where each app runs on AWS, per stage

Every audience is one API surface, one OpenAPI document and one application.
A product app holds no auth code: <AuthProvider> is the whole integration.

Create options:
  create asks what the project has, in six languages; Enter takes the recommended
  answer, always the first. What was answered is kept in .turystack/create.json.
  --answers <file>         A JSON file with the answers, one key per question; asks nothing,
                           and what it leaves out is the recommended
  --language <locale>      The language of the questions: pt-br,en,es,fr,de,it (default pt-br)
  --locales <list>         locales the apps ship, the first is the base: pt-br,en,es,fr,de,it
                           (default: the language of the questions)
  --no-skills              Skip installing the Turystack skills
  --whatsapp               Prove the phone with a code by WhatsApp (Meta Cloud API); --no-whatsapp
                           does not

Every app runs behind portless at http://<app>.<name>.localhost:1356, so
create and every add refuse to run on a Node older than 24.

Audience options:
  add audience asks what the flags leave open, in the language create was answered in.
  --platform <web|native|both>
                           a site, an app of iOS and Android, or both; native writes the API side
                           and the OAuth client only (--yes: web)
  --access <private|public>
                           private always asks to sign in; public opens some pages signed out
                           (--yes: private)
  --people <team|customer|platform>
                           who uses it: the company's team, the end user, or your own team
  --permissions <ns>       the permission namespace its routes check (default: its name; your own
                           team's app checks backoffice);
                           a namespace the catalogue already has gains no key — the
                           staff's native app checks console:* beside the console

Domain options:
  --entity <name>          its first aggregate, under src/entities/<name>/ (asked when omitted; --yes requires it)
  --id-prefix <abc>        the id prefix of that entity's table, 2–4 lowercase letters: schema.id('<abc>'),
                           ids <abc>_… (asked when omitted; --yes requires it; never derived from a name;
                           refused when another table or a library — obx, tre, idk — holds it)
  --prefix <ID>            the id prefix of its rules in the blueprint (default: from the name, iam → IAM)
  --code <abc>             its 3-letter code in the root package.json (turystack.domainCodes) — it names
                           its workers' AWS resources; default: the prefix lowercased when it has three
                           letters (BIL → bil), required otherwise; ntf and trl are reserved

Flow options:
  Not part of create: with one domain nothing crosses. The first flow brings
  domains/~orchestration with it, linked to apps/api (OrchestrationModule),
  apps/workers and the pipeline; the next ones only join it. The flow and its
  test are written from the operations it runs, under src/flows/<context>/<operation>/.
  --calls <list>           the operations it runs, in order, from two domains or more, each published
                           by its domain: iam/get-organization,billing/create-subscription (required)

Search index options:
  <name> is the table it searches (product, order_item). It writes the
  defineIndex and its test in domains/<domain>/src/search, registers
  SearchModule (postgres, DATABASE_URL) in apps/api, and the domain script
  database:search-index that writes the migration once the table exists.
  --id-prefix <abc>        the prefix of the table's key, schema.id('<abc>'): read from
                           packages/database/src/schema when the table is there (a value given must
                           agree), required when it is not, for the stub's key

DynamoDB options:
  Not part of create. It writes the dynamodb service (amazon/dynamodb-local)
  in docker-compose.yml, DYNAMODB_ENDPOINT and AWS_REGION in .env and
  .env.example, services.dynamodb in pipeline/pipeline.ts, and the AWS SDK
  clients of the nestjs-database adapter in every package that uses it.
  Running it twice changes nothing.

Redis options:
  Not part of create. It writes the valkey service (valkey/valkey, on
  127.0.0.1, its own volume, a health check) in docker-compose.yml,
  REDIS_URL in .env and .env.example, and a Redis section in README.md.
  Running it twice changes nothing.
  --for <list>             also register them in apps/api, on Redis: cache, lock,
                           idempotency, rate-limit — the libraries, REDIS_URL in the config schema, the app
                           module, and services.redis in pipeline/pipeline.ts

Skills options:
  --claude                 Install into .claude/skills
  --codex                  Install into .codex/skills
  --skills <harness,product-discovery,proof-mode,architecture,modeling,backend,frontend,frontend-primitives,ux,blueprint,code-review>

Shared options:
  --local-root <path>      Link a Turystack checkout instead of the published packages
  --skip-install
  --yes                    Use defaults and disable prompts
  --help
  --version

pnpm only: the workspace file is what the law detects a Turystack repository by,
and four package managers would mean four untested layouts.
`

/**
 * The scope of the repository the command is being run inside.
 *
 * `add` names the package it is about to write before it writes it, and the
 * name depends on which repository this is. Resolving it here means the summary
 * says `@acme/order` rather than a placeholder, and it means `add` refuses
 * outside a monorepo one step earlier than it used to.
 */
async function currentScope(): Promise<string> {
  const root = await requireWorkspaceRoot(process.cwd())

  return workspaceScope(await readWorkspaceName(root))
}

async function main(): Promise<void> {
  const args = process.argv.slice(2)

  const versionRequested = args.includes('--version')

  if (versionRequested) {
    process.stdout.write(`${VERSION}\n`)

    return
  }

  const helpRequested = args.includes('--help')

  if (helpRequested || args.length === 0) {
    process.stdout.write(HELP)

    return
  }

  const [command, subcommand] = args

  // Before any prompt or file: a repository written on a Node it cannot run
  // on fails much later, inside portless, far from the cause.
  assertSupportedNode(command)

  if (command === 'skills') {
    const parsed = parseSkillsArgs(args)

    await runSkills(await completeSkillsOptions(parsed, process.cwd()))

    return
  }

  if (command === 'create') {
    const parsed = parseCreateArgs(args)
    const answers = await completeCreateOptions(parsed, process.cwd())

    await runCreateWorkspace({
      ...answers,
      workingDirectory: process.cwd(),
    })

    return
  }

  if (command === 'add') {
    if (subcommand === 'audience') {
      const parsed = parseAddAudienceArgs(args)

      await runAddAudience({
        ...(await completeAddAudienceOptions(parsed, process.cwd())),
        workingDirectory: process.cwd(),
      })

      return
    }

    if (subcommand === 'domain') {
      const parsed = parseAddDomainArgs(args)

      await runAddDomain({
        ...(await completeAddDomainOptions(parsed, await currentScope())),
        workingDirectory: process.cwd(),
      })

      return
    }

    if (subcommand === 'flow') {
      await runAddFlow({
        ...parseAddFlowArgs(args),
        workingDirectory: process.cwd(),
      })

      return
    }

    if (subcommand === 'search-index') {
      const parsed = parseAddSearchIndexArgs(args)

      await runAddSearchIndex({
        ...(await completeAddSearchIndexOptions(parsed, await currentScope())),
        workingDirectory: process.cwd(),
      })

      return
    }

    if (subcommand === 'dynamodb') {
      const parsed = parseAddDynamodbArgs(args)

      await runAddDynamodb({
        ...parsed,
        workingDirectory: process.cwd(),
      })

      return
    }

    if (subcommand === 'redis') {
      const parsed = parseAddRedisArgs(args)

      await runAddRedis({
        ...parsed,
        workingDirectory: process.cwd(),
      })

      return
    }

    throw new Error(
      'Available: turystack add audience, add domain, add flow, add search-index, add dynamodb, add redis',
    )
  }

  throw new Error('Available commands: turystack create, add, skills')
}

main().catch((error: unknown) => {
  if (
    error instanceof CreatePromptCancelledError ||
    error instanceof AddAudiencePromptCancelledError ||
    error instanceof AddDomainPromptCancelledError ||
    error instanceof AddSearchIndexPromptCancelledError ||
    error instanceof SkillsPromptCancelledError
  ) {
    return
  }

  const message = error instanceof Error ? error.message : String(error)

  log.error(message)
  process.exitCode = 1
})
