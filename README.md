<div align="center">
  <a href="https://tury.dev"><img src="https://tury.dev/logo.svg" alt="Turystack" width="88" height="88" /></a>
  <h1>@turystack/cli</h1>
  <p>Creates a Turystack monorepo and adds apps, domains and skills to it.</p>
  <p>
    <a href="https://www.npmjs.com/package/@turystack/cli"><img src="https://img.shields.io/npm/v/@turystack/cli" alt="npm version" /></a>
    <a href="https://github.com/turystack/cli/actions/workflows/typecheck.yml"><img src="https://github.com/turystack/cli/actions/workflows/typecheck.yml/badge.svg?branch=main" alt="Typecheck" /></a>
    <a href="https://github.com/turystack/cli/actions/workflows/tests.yml"><img src="https://github.com/turystack/cli/actions/workflows/tests.yml/badge.svg?branch=main" alt="Tests" /></a>
    <a href="https://github.com/turystack/cli/actions/workflows/build.yml"><img src="https://github.com/turystack/cli/actions/workflows/build.yml/badge.svg?branch=main" alt="Build" /></a>
    <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&amp;logoColor=white" alt="TypeScript" /></a>
  </p>
  <p>
    <a href="https://tury.dev/libs/cli">Documentation</a> ·
    <a href="https://www.npmjs.com/package/@turystack/cli">npm</a> ·
    <a href="https://github.com/turystack/cli/issues">Issues</a>
  </p>
</div>

## What it solves

Local-first scaffolding for Turystack products. It creates monorepos, and only
monorepos: a product with one API and a product with six apps have the same
tree, because a domain is a package either way.

- **A repository that already signs people in:** API, sign-in app, console and backoffice, on OAuth with PKCE.
- **Growth by command:** `turystack add` writes a domain, a flow, an app, a search index, DynamoDB or Redis.
- **CI from the first commit:** the GitHub Actions workflow is generated from `pipeline/pipeline.ts`.
- **Agent skills** installed into `.claude/skills` or `.codex/skills`.

## Installation

```bash
npx @turystack/cli create acme   # no install
pnpm add -g @turystack/cli       # or the `turystack` command, everywhere
```

## Quick start

```bash
npx @turystack/cli create acme
cd acme
pnpm install
pnpm docker:up
pnpm build
pnpm database:generate && pnpm database:migrate && pnpm infra:local && pnpm database:seed
pnpm dev
```

That repository already signs people in. Every app runs behind
[portless](https://github.com/vercel-labs/portless) at a name instead of a
port — `http://api.acme.localhost:1356`, `http://auth.acme.localhost:1356`,
`http://console.acme.localhost:1356`, `http://backoffice.acme.localhost:1356`
and `http://blueprint.acme.localhost:1356` — so the repository needs Node 24. `create` and every `add` check it before
anything else: on an older Node they stop with the version found and the one
required, and write nothing (pnpm alone would only warn, `WARN Unsupported
engine`, and the first `pnpm dev` would fail inside portless).

## What `create` produces

```text
apps/
├── api           the API: auth, console and backoffice audiences, and the authorization server
├── auth          the sign-in application — every auth screen in the repository
├── console       the organization's app, scoped to one organization
├── backoffice    the operator's app, across every organization
├── customer      the end user's app, when asked for: only its folder for now
└── blueprint     the project's Docs, Board and Design, behind an access code
domains/
└── iam           @acme/iam — people, organizations, workspaces, roles, permissions
packages/
├── database      @acme/database — schema, relations, migrations
├── events        @acme/events — every event, and the AsyncAPI document
├── theme         @acme/theme — the design, as one stylesheet
├── web-ui        @acme/web-ui — what every web app renders the same way; it fetches nothing
├── mobile-ui     the native pair of web-ui: only its folders for now, code arrives with the first native app
└── oauth-clients @acme/oauth-clients — who may sign a person in
pipeline/
└── pipeline.ts   what CI runs: every app, domain and package, read by @turystack/pipeline
.github/workflows/
└── pull-request.yml  generated from pipeline/pipeline.ts — never edited by hand
```

What should not run yet takes `enabled: false` in `pipeline/pipeline.ts` — and, for an
app, in `infra/infra.ts` too: `{ enabled: false, kind: 'docs', name: 'blueprint' }`.

`create` asks everything about the end user's app and records the answers in
`.turystack/create.json`. Of the app it writes only `apps/customer`, the empty
folder: no screen, no entry in the pipeline or the infra. Beside the console,
`turystack add audience customer` fills it. When the data belongs to the person
(`tenancy: users`), the API is born with the `customer` audience, and the end
user signs in on the app's own screens: its OAuth client is native, with no
address to come back to.

Apart from `packages/mobile-ui` and `apps/customer`, nothing here is a placeholder waiting to be replaced. `domains/iam` stores real
people, hashes real passwords, links real provider accounts and seeds the
platform organization, the system roles and the permission catalogue; the auth
routes complete a real Authorization Code + PKCE flow.

The model is snake_case end to end: the column, the Zod key, the entity property
and the field on the wire are one spelling, and closed-set values are lowercase
(`active`, `single`, `customer`).

## Languages

```bash
turystack create acme --locales pt-br,en,es   # default: pt-br; asked when interactive
```

The locales are `pt-br`, `en`, `es`, `fr`, `de` and `it`. `pt-BR` and `pt_BR`
are read as `pt-br`; a locale the CLI has no translations
for is refused. The base is the first locale listed.

Every web app and the workers, who send the e-mails, are born translated, on use-intl, with `src/i18n/<locale>/` per
locale and the base `as const`, so another locale missing a key fails `tsc`.

- **Web apps** translate an API error by its `code`, and the prefix of the
  code is the namespace (ERR-9): `oauth.invalid_grant` is
  `oauth.errors.invalid_grant`. Every app is born with one namespace per
  prefix a generated API answers with — `iam` (the domain's catalogue),
  `access` (the guards' `access.unauthorized` / `access.forbidden`),
  `validation` (`validation.invalid_payload`), `oauth`, `social_auth`,
  `database`, `i18n` — plus `app`, which holds the category codes Nest
  answers with on its own (`NOT_FOUND`, `INTERNAL_SERVER_ERROR`…), and one
  namespace per domain `add domain` creates. Every one of those codes has
  words in every locale; the API's English `message` shows only for a code
  the dictionary has no entry for. A code that means "you may not"
  (`access.forbidden`, `iam.out_of_scope`, `FORBIDDEN`…) renders the denied
  surface instead of an error with a retry.
  Apps start in the locale the browser asks for (the one stored after a
  switch first), switch without a reload, and, once signed in, follow the
  profile — a switch made on screen wins over a profile read already on its
  way, and a switch the profile could not save is undone and explained.
- **The API** starts with no namespace: it translates only what it sends to a
  person (emails), and a namespace is born with its first message — `add
  domain` does not create one there. It stores each account with the locale it
  signed up in, and the profile accepts only a locale the product ships.

The CLI writes the copy of every screen it generates in all six locales. `add domain` adds the domain's namespace to every web app, in every
locale, with the words for its `<domain>.not_found`. A domain cannot take the
name of a namespace the CLI writes or of a library's error prefix (`app`,
`iam`, `validation`, `oauth`, `social_auth`, `database`, `i18n`, `http`,
`email`, `lock`, `rate_limit`, `storage`, `idempotency`, `resilience`;
`rate-limit` is read as `rate_limit`). `add audience` creates its app in the locales the
repository already ships. Both check every marker, barrel, registry and
solution file they edit before writing any: one missing fails with nothing
written.

## Growing the repository

```bash
turystack add audience partner  # an API surface and the app that consumes it; asks site or app, private or public
turystack add domain billing --entity subscription --id-prefix sub  # domains/billing — @acme/billing, src/entities/subscription/
turystack add flow subscription/create-subscription --calls iam/get-organization,billing/create-subscription  # an action that crosses domains
turystack add search-index catalog product  # full-text search on a table
turystack add dynamodb          # DynamoDB local, for a table on the DynamoDB adapter
turystack add redis --for cache # Valkey (Redis) local, and CacheModule in apps/api
turystack skills                # the Turystack skills, into .claude/skills
```

`add domain` also declares the domain's 3-letter code in the root
`package.json`, under `turystack.domainCodes` (`gate:domain-codes`, `PRJ-17`):
the code names every AWS resource of its workers handlers
(`<stage>-<project>-<dom>-<handler>-<type>`). It is the rule id prefix
lowercased when that prefix has three letters (`--prefix BIL` → `bil`, and
`billing` gives `BIL` by itself); a prefix of another length needs
`--code <abc>` (`add domain data-transfer --entity export-job --code dtr`), and
the prompt asks for it when `--yes` is off. A malformed code, one another
domain holds, or a library consumer's (`eml`, `trl`) is refused with nothing
written.

`--id-prefix <abc>` is the entity table's id prefix — its keys are
`sub_<24 base62>`, made by `@turystack/nestjs-database` on insert
(`schema.id('sub')`). It is 2 to 4 lowercase letters, never derived from the
name: the prompt asks for it, and with `--yes` it is required. One another
table already declares, or one the libraries keep (`obx`, `tre`, `idk`), is
refused with nothing written. `add search-index` reads the prefix from the
table, and asks for it only when the table does not exist yet.

`add domain` and `add audience` also name their project in
`pipeline/pipeline.ts` and render `.github/workflows` again, so its tests and
build run in CI from the first pull request; `pnpm pipeline:check` fails on a
project folder the declaration misses, a workflow edited by hand or written
without the generator. A new domain has no repository yet; its first one
brings database cases in the `.test.ts` of the use-cases it serves and the
global setup that creates their database (`TST-10`, `gate:domain-database-tests`),
and its `Unit Tests · <domain>` job runs them on the declared services.

`add flow <context>/<operation> --calls <list>` writes an action that crosses
domains, in `domains/~orchestration` (`@acme/orchestration`). `create` does not
write that package: with IAM alone nothing crosses, and a package with no flow
has no test, which its `Unit Tests` job refuses. The first flow brings it, with
`OrchestrationModule` in `apps/api`, the link in `apps/workers` and its entry
in `pipeline/pipeline.ts`; the next ones are only added to it. `--calls` names
the operations in the order they run, from two domains or more, each exported
by its domain's `src/index.ts`. The flow is born calling them, in
`@Transactional()` when one of them writes, with a unit test; an operation that
is missing fails with nothing written. The route or the handler that calls the
flow is yours: until it exists, `gate:operation-called` (`UC-17`) reports it.

`add audience` is one command because an audience and an application are one
decision. It asks, in the language `create` was answered in, what the app is,
whether it opens signed out and who uses it; each flag answers one of the
three, and `--yes` takes a private site:

| Flag | Answers | What it writes |
| --- | --- | --- |
| `--platform` | `web` · `native` · `both` | a site; the API side of an app of iOS and Android, with an OAuth client of kind `native` and no folder; or the two in one audience, the app's client named `<name>-app` |
| `--access` | `private` · `public` | a private app always asks to sign in; a public one has an open tree (`routes/_open`) that renders signed out, beside the authenticated one (`routes/_app`) |
| `--people` | `team` · `customer` · `platform` | the company's team or the end user, acting for an organization; or your own team, on the `backoffice` permissions. A repository whose data belongs to the person has no `team` |

The answer is kept in `.turystack/create.json`. `create` writes the apps it was
asked for beside the console and the backoffice with the same code. The native
project itself is not generated yet. `support`, `test` and `workers` are taken
names, beside what `create` writes.

For a site, it writes `/api/v1/partner`, creates `apps/partner`, registers the OAuth
client in `packages/oauth-clients`, adds `PARTNER_ORIGIN` to the `.env` of the root
and of `apps/auth`, and wires it into the API: its controllers in
`src/modules/audiences/partner.module.ts`, which `app.module.ts` imports, its origin and its OpenAPI project. The app
is born with its E2E suite, one suite on two targets in Playwright (`test:e2e`
and `test:e2e:smoke` on the local target, `test:smoke` and `test:e2e:full` on a stage), so the
pipeline runs E2E Tests, E2E Smoke and E2E Full for it.

The application it creates contains **no authentication code**. One line in
`src/layouts/root-layout/` is the whole integration:

```tsx
<AuthProvider client="partner">
```

In a public app that line is `<OpenAuthProvider client="shop">`, which holds no
page back, and `<SessionBoundary>` wraps the authenticated tree in
`src/routes/_app.tsx`. An open page's action that needs a person calls `signIn`
of `useOpenSession()`, and the person comes back to the same address.
The frame and the first page of the open tree are `OpenApplicationLayout` and
`OpenApplicationWelcome` of `packages/web-ui`, written with the first public app.

**Its permissions.** An audience's routes check keys of one permission
namespace, and a namespace is a business capability, not an app. By default it
is the audience's own name. `--permissions <namespace>` points it at another:

```bash
turystack add audience member --platform native --permissions customer   # an app of the people checkout serves
turystack add audience management --platform native --permissions console  # the staff's app, on the console's keys
```

The generated controller guards with `PERMISSION.<namespace>.profile.*`, and
its contract and E2E expect `<namespace>:profile.read`. A namespace the
catalogue already publishes gains no key; a new one gets its profile pair in
`PERMISSION_KEYS`, `PERMISSION` and the seeds. Either way the audience is
declared in `AUDIENCE_ACCESS`, with its namespace and its OAuth client:

```ts
member: {
  clients: ['member'],
  permissions: 'customer',
},
```

`AccessModule` refuses to boot on an undeclared audience. A catalogue older
than `AUDIENCE_ACCESS`, with no `// turystack:audience-access` marker, gets no
entry. A session reaches only the audiences that name its client (401
otherwise), and each client keeps its own pair of cookies on the API's host
(`session_<client>`, `refresh_<client>`).

`add search-index <domain> <name>` declares a `@turystack/nestjs-search`
index on the table `<name>`. It writes `domains/<domain>/src/search/<name>.index.ts`
(fields from the table's text columns in `packages/database`, tenant
`organization_id`) and its contract test on the memory adapter, exports it
from the domain, and registers `SearchModule` once in the API, in
`src/modules/platform/search.module.ts` (`postgres` on `DATABASE_URL`). The migration is the domain's
`pnpm --filter @acme/<domain> database:search-index <name>`, run after the table's
own migration exists: it creates a drizzle custom migration and fills it with
`searchIndexSql(index)` from the library.

`add dynamodb` adds what `create` leaves out — nothing generated uses
DynamoDB. It writes the `dynamodb` service in `docker-compose.yml`
(`amazon/dynamodb-local:2.5.2`, in memory, on the repository's instance port
plus two), `DYNAMODB_ENDPOINT` and `AWS_REGION` in `.env` and `.env.example`,
`dynamodb: '2.5.2'` in the `services` of `pipeline/pipeline.ts` (so a
domain's database cases meet it in CI too) and renders `.github/workflows` again,
and `@aws-sdk/client-dynamodb` and `@aws-sdk/lib-dynamodb` — the optional peers
of the `@turystack/nestjs-database` DynamoDB adapter — in every package that
depends on that library. A value or a version already there is kept, so a
second run changes nothing; a missing `# turystack:compose-services` marker or
`services` block fails with nothing written.

`add redis` adds the other service `create` leaves out — nothing generated
reads Redis. It writes the `valkey` service in `docker-compose.yml`
(`valkey/valkey:9.1.4-alpine`, on `127.0.0.1` at the repository's instance port
plus three, its `valkey_data` volume and a `valkey-cli ping` health check),
`REDIS_URL=redis://127.0.0.1:<port>` in `.env` and `.env.example` — the name
`@turystack/nestjs-cache`, `nestjs-lock`, `nestjs-idempotency` and
`nestjs-rate-limit` read — and a `## Redis` section in the root `README.md`.
`--for cache`, `--for lock`, `--for idempotency` or `--for rate-limit` (a list
works: `--for cache,lock`) also registers those modules in `apps/api`, one file each in
`src/modules/platform/`, on `REDIS_URL` with `adapter: 'redis'` — their default is DynamoDB — and none
brings another, with the libraries and `ioredis` in its `package.json`, `'REDIS_URL'` in
its config schema, `redis` in the `services` of `pipeline/pipeline.ts`, at
the compose's Valkey tag, and `cache: redis()` in `infra/infra.ts`: each stage
gets its own Redis at the next deploy, with its cost, and `REDIS_URL` from it.
`apps/workers` is not wired: its handlers run as Lambda functions, and a
handler that needs Redis registers it there by hand. A value or a module already
there is kept, so a second run changes nothing.

## Skills

```bash
turystack skills                              # pick skills and agents interactively
turystack skills --skills harness,blueprint --claude --yes
```

Keys for `--skills`: `harness`, `proof-mode`, `architecture`, `modeling`,
`backend`, `frontend`, `frontend-primitives`, `ux`, `blueprint`,
`code-review`. Targets are `--claude`
(`.claude/skills`) and `--codex` (`.codex/skills`).

`turystack create` installs every key into `.claude/skills`. Each skill lands
under its canonical name (`turystack-harness`, …) and is rewritten on every
install: a project reads it and never edits it.

What the product does is not a skill. It lives in `blueprint/` — the domains,
their rules and criteria, the model, the API, events, schedulers and webhooks —
written per `turystack-blueprint`. The board of tasks is `.board/`, at the root:
`board.json`, written by `create`, one `tasks/T-<n>.json` per task, and each
delivery report under `reports/T-<n>/`, shown in the blueprint's **Board** page:
a delivery by its parts, each with who leads it, what it waits for and its report.
The root's `check`, `typecheck` and `test` also exist as `:backend` and
`:frontend`, which `turystack-proof run --part` runs, so one side's unfinished
code never holds the other.

## Sources: published or a checkout

```bash
# the published packages — the default
npx @turystack/cli create acme

# a Turystack checkout, for library work
pnpm --dir cli build
node cli/dist/index.js create acme --local-root .
```

**The published packages** are the default: every Turystack dependency is a
registry range, and the repository has no `pnpm.overrides`.

**Local mode** is opt-in — `--local-root <path>` or `TURYSTACK_LOCAL_ROOT` —
and is how a product is built against libraries that are not published yet.
A path that is not a Turystack checkout is refused, never ignored. Every Turystack dependency is a `file:`
spec pointing into the checkout. pnpm *injects* a `file:` directory: it copies
the library into the workspace's virtual store and resolves the library's
peers — `@nestjs/*`, `zod`, `react`, the other `@turystack/*` — in the
workspace, so there is one `@nestjs/core` and one `react`, the workspace's,
never the checkout's own `node_modules`. That is why it is `file:` and not
`link:`: a symlink would make Node resolve the library's imports from the
checkout, and a second `@nestjs/core` breaks dependency injection.

An injected copy is identified by how its peers resolved, so the CLI makes
sure they resolve one way only:

- every generated package declares the Turystack peers of what it depends on
  (`domains/iam` declares `@turystack/nestjs-config` because
  `nestjs-database`, `nestjs-context` and `nestjs-access` peer on it). A peer
  nobody declares is auto-installed from the registry, and the library is
  then copied twice — the API once failed at boot with `Nest can't resolve
  DatabaseRepository`, holding two `DatabaseModule` classes;
- the root `package.json` carries `pnpm.overrides` with one `file:` spec per
  Turystack package, so a library that asks for another by a registry range
  (`backend-config` → `@turystack/config@^1`) gets the local one too.

`ls node_modules/.pnpm | grep @turystack+nestjs-database` shows one entry.

The cycle: change a library in the checkout, build it (`pnpm --dir <lib>
build` — the product consumes `dist`), then run `pnpm install` in the
product. The injected files are hard links, so an edit made in place shows
up at once, but a build that recreates `dist` writes new files the product
does not see until `pnpm install` links them again. When the libraries are
published, a product moves to the registry by replacing each `file:` spec with
the published range and dropping `pnpm.overrides` — or by creating it without
`--local-root` from the start, which writes ranges and no overrides.

Every generated package is formatted with Biome before the CLI finishes —
backend packages with the backend config, frontend ones with the frontend
config. This happens with `--skip-install` too; the CLI carries its own
formatter for that case.

## Non-interactive

```bash
node cli/dist/index.js create acme --yes --local-root .
node cli/dist/index.js add audience partner --yes --local-root .
node cli/dist/index.js add domain order --entity order --id-prefix ord --yes --local-root .
node cli/dist/index.js add flow order/create-order --calls iam/get-organization,order/create-order --local-root .
node cli/dist/index.js add search-index order order --yes --local-root .
node cli/dist/index.js add dynamodb --skip-install
node cli/dist/index.js add redis --for cache --skip-install --local-root .
```

Run `node cli/dist/index.js --help` for all options.

## pnpm only

`pnpm-workspace.yaml` is what the law detects a Turystack repository by, and
supporting four package managers would mean four workspace layouts, of which
three would never be exercised.

## Source organization

`src/index.ts` only routes. `src/workspace/` holds what every command needs —
workspace discovery, the package table, env merging, Biome config resolution.
`src/commands/create/templates/` holds one module per generated package, and
`src/commands/add/` holds the commands that grow an existing repository.

## Documentation

Options, API reference and examples:

**https://tury.dev/libs/cli**

## Development

```bash
pnpm install
pnpm typecheck
pnpm check
pnpm test
pnpm build
```
