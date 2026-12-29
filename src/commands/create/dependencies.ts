import { PORTLESS_VERSION } from '../../workspace/portless.js'
import type { Features } from './questions/features.js'

/**
 * The dependency sets a generated repository is built from.
 *
 * They live in one file because they answer one question — what does this kind
 * of package need — and because a peer that is declared in the library and
 * missing here is a project that installs cleanly and fails at boot. That is
 * how `@turystack/react-i18n` and `@turystack/nestjs-context` went missing from
 * the generated apps for as long as they did.
 */

// The root config extends the baseline. It used to extend the backend package,
// which meant a monorepo declared itself a backend and every frontend file the
// nested configs did not reach was linted by NestJS rules.
// `@turystack/pipeline` renders `.github/workflows` from `pipeline/pipeline.ts`;
// `@turystack/infra` is what `infra/infra.ts` declares with and deploys.
export const ROOT_TURYSTACK = [
  '@turystack/config',
  '@turystack/infra',
  '@turystack/pipeline',
  '@turystack/proof-mode-gates',
] as const

// `@turystack/query-dsl` is a peer of `@turystack/nestjs-database`: `findPage`
// takes its filter types and resolves its date ranges at runtime.
// `@turystack/nestjs-config` is a peer of it too. Every set below declares the
// Turystack peers of what it lists (`packages.test.ts` checks it): a peer left
// out is auto-installed from the registry, the library is then copied once
// per peer set, and Nest sees two `DatabaseModule` classes at boot.
// `@turystack/nestjs-oauth` because the schema spreads `oauthStoreTables`, the
// table of the sign-ins in progress; `nestjs-access` and `nestjs-server` are
// its peers, and `nestjs-context` and `nestjs-logger` theirs, declared as the
// API declares them so pnpm links one copy of each.
export const DATABASE_TURYSTACK = [
  '@turystack/exceptions',
  // A peer of nestjs-oauth: its contract answers a sign-in with
  // `NextActionSchema`, so the copy linked here declares it as the API does.
  '@turystack/fields',
  '@turystack/nestjs-access',
  '@turystack/nestjs-config',
  '@turystack/nestjs-context',
  '@turystack/nestjs-database',
  // An optional peer of nestjs-database, real: its i18n writes request their
  // translation through `@turystack/nestjs-events/publisher` (imported on
  // demand) and `/translation` consumes `TranslationRequested`. The API, IAM
  // and the workers declare it, so the copy linked here must too, or pnpm
  // resolves a second nestjs-database without it — two `DatabaseModule`
  // classes, and a translation request that finds no publisher.
  // `generated-imports.test.ts` checks it.
  '@turystack/nestjs-events',
  // The schema spreads `notificationTables`, the inbox and the deliveries of
  // nestjs-notifications; i18n, http and resilience are its peers.
  '@turystack/i18n',
  '@turystack/nestjs-http',
  '@turystack/nestjs-i18n',
  '@turystack/nestjs-logger',
  '@turystack/nestjs-notifications',
  '@turystack/nestjs-oauth',
  '@turystack/nestjs-resilience',
  '@turystack/nestjs-server',
  '@turystack/query-dsl',
  '@turystack/nestjs-testing',
  // An optional peer of nestjs-events, which the API and the workers declare.
  '@turystack/nestjs-idempotency',
] as const

export const IAM_TURYSTACK = [
  '@turystack/entity',
  '@turystack/exceptions',
  // \`ACTION_IMPACT_SAMPLE_MAX\`: an impact read samples at most that many rows.
  '@turystack/fields',
  '@turystack/nestjs-access',
  // The clock is a declared dependency (`ARC-TOP-7`), and `ClockService` is
  // where it is read: a `new Date()` in the domain is a gate finding.
  // A peer of nestjs-context, nestjs-database and nestjs-access.
  '@turystack/nestjs-config',
  '@turystack/nestjs-context',
  '@turystack/nestjs-database',
  // An optional peer of nestjs-context. Optional means pnpm does not install
  // it, not that it ignores it: the API declares the logger, so a domain that
  // does not gets its own copy of nestjs-context, and the API two
  // \`ContextModule\` classes. \`generated-imports.test.ts\` checks it.
  '@turystack/nestjs-logger',
  '@turystack/query-dsl',
  // The use-cases that send a code or an invitation inject `NotificationService`,
  // and `CompleteSignInOrchestrator` closes the OAuth authorization in progress. The rest
  // are their peers, declared as the API declares them: a peer set that
  // differs links a second copy, and the API's `NotificationService` would not be
  // the one the domain asks for.
  '@turystack/i18n',
  '@turystack/nestjs-events',
  '@turystack/nestjs-http',
  '@turystack/nestjs-i18n',
  '@turystack/nestjs-notifications',
  '@turystack/nestjs-oauth',
  '@turystack/nestjs-resilience',
  '@turystack/nestjs-server',
  // An optional peer of nestjs-events, which the API and the workers declare.
  '@turystack/nestjs-idempotency',
  // The person's photo: the profile's write takes the file sent to the storage.
  '@turystack/nestjs-storage',
  '@turystack/utils',
] as const

export const API_TURYSTACK = [
  '@turystack/entity',
  '@turystack/exceptions',
  '@turystack/fields',
  // `I18nService.resolve` turns `Accept-Language` into the locale an account
  // is stored with; `LocaleMessages` keeps every locale of `src/i18n` complete.
  '@turystack/i18n',
  '@turystack/nestjs-access',
  '@turystack/nestjs-config',
  '@turystack/nestjs-context',
  '@turystack/nestjs-database',
  '@turystack/nestjs-events',
  // A peer of nestjs-notifications, and nestjs-resilience its own.
  '@turystack/nestjs-http',
  '@turystack/nestjs-i18n',
  // A creation repeated with its key runs once: registered in its platform module,
  // on the storage the project chose. The workers deduplicate their messages
  // through it too, on the stage's DynamoDB table.
  '@turystack/nestjs-idempotency',
  // Registered in the app module: \`Server.create\` hands it to Nest, and the
  // errors the API answers are logged through it, masked.
  '@turystack/nestjs-logger',
  // What the domains tell people: \`notificationService.send\` publishes the
  // request through nestjs-events after the commit — to the stage's bus, which
  // apps/workers consumes and delivers.
  '@turystack/nestjs-notifications',
  '@turystack/nestjs-oauth',
  '@turystack/nestjs-resilience',
  '@turystack/nestjs-server',
  '@turystack/nestjs-social-auth',
  // The files people send, straight from the browser to the bucket: the route
  // that signs an upload is the library's, on each audience that offers one.
  '@turystack/nestjs-storage',
  // The test audience (`/api/v1/test`), registered in every stage and closed
  // without `TEST_API_KEY`: the E2E suite's runs, tenants, seed and cleanup.
  '@turystack/nestjs-testing',
  '@turystack/query-dsl',
] as const

/**
 * What `add search-index` gives a package that declares or registers an
 * index: the library and its Turystack peers. `@turystack/nestjs-search`
 * imports Nest, the config module and the query-dsl types from its barrel, so
 * a domain that only calls `defineIndex` still resolves all of them.
 */
export const SEARCH_TURYSTACK = [
  '@turystack/exceptions',
  // `PrefixedIdSchema` types a prefixed key or tenant of the document.
  '@turystack/fields',
  '@turystack/nestjs-config',
  '@turystack/nestjs-search',
  '@turystack/query-dsl',
] as const

/**
 * The third-party peers of `@turystack/nestjs-search`. `pg` is optional for
 * the library and declared anyway: left out, the domain links a second copy
 * resolved without it, as `IAM_DEPENDENCIES` explains for nestjs-database.
 */
export const SEARCH_DEPENDENCIES = {
  '@nestjs/common': '^11.0.0',
  '@nestjs/core': '^11.0.0',
  '@opentelemetry/api': '^1.9.0',
  pg: '^8.0.0',
  'reflect-metadata': '^0.2.0',
  zod: '^4.5.0',
} as const

/**
 * What `add dynamodb` gives every package that depends on
 * `@turystack/nestjs-database`: the two optional peers its DynamoDB adapter
 * imports lazily (`adapter: 'dynamodb'`). Every one of those packages, not
 * only the API: a peer one of them declares and another does not links two
 * copies of nestjs-database, as `IAM_DEPENDENCIES` explains for `pg`.
 */
export const DYNAMODB_DEPENDENCIES = {
  '@aws-sdk/client-dynamodb': '^3.1090.0',
  '@aws-sdk/lib-dynamodb': '^3.1090.0',
} as const

export const WEB_TURYSTACK = [
  '@turystack/fields',
  // `resolveLocale` picks the starting locale, `LocaleMessages` keeps every
  // locale of `src/i18n` complete, and @turystack/react-i18n needs it as a peer.
  '@turystack/i18n',
  // \`@turystack/infra/site-config\`: the shape of the stage's \`/config.json\`,
  // which the infra writes, \`loadSiteConfig\` reads at boot and the Vite
  // server answers in development. That entry imports nothing at runtime.
  '@turystack/infra',
  // Filters, sorting and pagination parse and serialise through the same lib
  // the API validates with; the SDK carries the transport, not the rules.
  '@turystack/query-dsl',
  '@turystack/react-hooks',
  // A peer of @turystack/react-ui: without it the first label a screen renders
  // fails to resolve.
  '@turystack/react-i18n',
  '@turystack/react-icons',
  '@turystack/react-ui',
] as const

/** `packages/web-ui`: its account screens look a time zone up by name. */
export const WEB_UI_TURYSTACK = [
  ...WEB_TURYSTACK,
  '@turystack/utils',
] as const

/**
 * A web app: what every web package takes, plus the SDK — generated into
 * `src/~sdk` from the audience's OpenAPI, over TanStack Query. Only an app
 * talks to the API, so only an app has it.
 */
export const WEB_APP_TURYSTACK = [
  ...WEB_TURYSTACK,
  '@turystack/react-query-sdk',
] as const

/** The operators' app where there are companies: its people list drops the repeated ones. */
export const COMPANY_BACKOFFICE_TURYSTACK = [
  ...WEB_APP_TURYSTACK,
  '@turystack/utils',
] as const

/**
 * What a web app, `packages/web-ui` and `packages/oauth-clients` test with: the
 * vitest and Biome configs, and `@turystack/react-testing` — the unit harness
 * (`renderWithProviders`) and the E2E suite (`/e2e`) against a stage.
 */
export const WEB_TEST_TURYSTACK = [
  '@turystack/frontend-config',
  '@turystack/react-testing',
] as const

/**
 * `packages/theme`: the build reads `@turystack/react-ui`'s tokens from its
 * stylesheet. react-ui's Turystack peers come with it — the same ones
 * `WEB_TURYSTACK` gives web-ui — so the theme links the copy web-ui links
 * instead of a second one resolved from the registry.
 */
export const THEME_TURYSTACK = [
  // The config `scripts/` — the build — is checked with.
  '@turystack/backend-config',
  '@turystack/i18n',
  // The native target's converter and token contract: native-ui's own
  // `theme-from-css` entry, which `scripts/native-theme.mjs` imports.
  '@turystack/native-ui',
  '@turystack/react-hooks',
  '@turystack/react-i18n',
  '@turystack/react-icons',
  '@turystack/react-ui',
] as const

/** What bundles the Lambda handlers, and an API cut into functions. */
const ESBUILD_VERSION = '0.28.2'

export const ROOT_DEV = {
  '@biomejs/biome': '2.5.4',
  portless: PORTLESS_VERSION,
  typescript: '^7.0.2',
} as const

export const BACKEND_PACKAGE_DEV = {
  '@types/node': '^24.0.0',
  // Every package writes its internal imports as `@/…`; `tsc` leaves the
  // specifier alone in the emitted JavaScript, and Node cannot resolve it.
  'tsc-alias': '^1.8.0',
  typescript: '^7.0.2',
} as const

export const TEST_DEV = {
  '@vitest/coverage-v8': '^4.0.0',
  vitest: '^4.0.0',
} as const

export const DATABASE_DEPENDENCIES = {
  // An optional peer of nestjs-database and nestjs-idempotency: the client of
  // the workers' deduplication table, one copy for the repository.
  '@aws-sdk/client-dynamodb': '^3.1090.0',
  'drizzle-orm': '>=0.44.0',
  pg: '^8.0.0',
} as const

/**
 * The third-party peers of the Turystack libraries, declared by every package
 * that installs them: a required peer nobody declared is auto-installed from
 * the registry, outside the versions the rest of the repository agreed on.
 * The Nest libraries ask for these three;
 */
export const NEST_PEERS = {
  '@nestjs/common': '^11.0.0',
  '@nestjs/core': '^11.0.0',
  'reflect-metadata': '^0.2.0',
} as const

/** …and `@turystack/entity` serialises with this one. */
export const ENTITY_PEERS = {
  superjson: '^2.2.6',
} as const

/**
 * The third-party peers of `@turystack/nestjs-server`, which nestjs-oauth
 * asks for: every package that links nestjs-oauth declares them at the API's
 * versions, so pnpm resolves one copy of it.
 */
export const SERVER_PEERS = {
  '@nestjs/swagger': '^11.0.0',
  '@scalar/nestjs-api-reference': '^1.0.0',
  express: '^5.0.0',
  'nestjs-zod': '^5.0.0',
  rxjs: '^7.8.0',
} as const

/**
 * The third-party peers of `@turystack/nestjs-notifications`: SES, the e-mail
 * renderer and React for the templates, and `use-intl`, nestjs-i18n's own.
 */
export const NOTIFICATION_PEERS = {
  '@aws-sdk/client-sesv2': '^3.1090.0',
  // An email's HTML: rendered on React DOM's server renderer.
  '@react-email/render': '^2.1.1',
  // `use-intl/core` is what @turystack/nestjs-i18n translates with, and it
  // imports `react` at runtime (`initializeConfig` calls `cloneElement`): an
  // app without it boots into ERR_MODULE_NOT_FOUND.
  react: '^19.2.7',
  'react-dom': '^19.2.7',
  // The e-mail layout and its blocks (Tailwind, Button…).
  'react-email': '^6.11.3',
  'use-intl': '^4.14.9',
} as const

/**
 * The optional peer the SMTP transport sends with. Every package that links
 * `@turystack/nestjs-notifications` declares it, so pnpm resolves one copy.
 */
export const SMTP_PEERS = {
  nodemailer: '^10.2.1',
} as const

/**
 * The optional peers a realtime publish is signed with, for AppSync Events.
 * Every package that links `@turystack/nestjs-notifications` declares them,
 * as `SMTP_PEERS` are.
 */
export const REALTIME_PEERS = {
  '@aws-sdk/credential-provider-node': '^3.972.101',
  '@smithy/hash-node': '^4.5.2',
  '@smithy/signature-v4': '^5.7.6',
} as const

/** The third-party peers of `@turystack/nestjs-storage`: the S3 client and what signs an upload. */
export const STORAGE_PEERS = {
  '@aws-sdk/client-s3': '^3.1090.0',
  '@aws-sdk/s3-presigned-post': '^3.1090.0',
  '@aws-sdk/s3-request-presigner': '^3.1090.0',
} as const

/**
 * The optional peer the Redis adapters connect with. nestjs-oauth asks for it
 * too, so every package that links it declares it, as `SMTP_PEERS` is.
 */
export const REDIS_PEERS = {
  ioredis: '^5.0.0',
} as const

/**
 * What the content translator calls the model through: an optional peer of
 * `@turystack/nestjs-database`, so every package that links the database
 * declares it, and the SDK it calls (`TRANSLATION_PEERS`).
 */
export const AI_LIBRARY = '@turystack/nestjs-ai'

/** The optional peer of `AI_LIBRARY`: the SDK of the provider chosen, and no other. */
export const TRANSLATION_PEERS = {
  anthropic: {
    '@anthropic-ai/sdk': '^1.12.0',
  },
  gemini: {
    '@google/genai': '^3.6.1',
  },
  openai: {
    openai: '^7.62.0',
  },
} as const

/** `packages/database`: the tables, and the Nest libraries that register them. */
export const DATABASE_PACKAGE_DEPENDENCIES = {
  ...DATABASE_DEPENDENCIES,
  ...NEST_PEERS,
  ...SERVER_PEERS,
  ...NOTIFICATION_PEERS,
  zod: '^4.5.0',
} as const

/** A domain `add domain` writes: a catalogue, and the entity it grows into. */
export const DOMAIN_DEPENDENCIES = {
  ...ENTITY_PEERS,
  zod: '^4.5.0',
} as const

export const DATABASE_DEV = {
  '@types/pg': '^8.0.0',
  '@vitest/coverage-v8': '^4.0.0',
  'drizzle-kit': '^0.31.0',
  // The optional peer of `@turystack/nestjs-database/testing`: the fakes a
  // domain's specs read build on it, so one version serves the repository.
  vitest: '^4.0.0',
} as const

export const API_DEPENDENCIES = {
  // The stage's test inbox (nestjs-testing reads it from S3), and the bus
  // nestjs-events publishes to.
  '@aws-sdk/client-eventbridge': '^3.1090.0',
  '@aws-sdk/client-s3': STORAGE_PEERS['@aws-sdk/client-s3'],
  '@nestjs/platform-express': '^11.0.0',
  ...SERVER_PEERS,
  ...NOTIFICATION_PEERS,
  zod: '^4.5.0',
  ...DATABASE_DEPENDENCIES,
  ...NEST_PEERS,
  ...ENTITY_PEERS,
} as const

export const API_DEV = {
  '@nestjs/testing': '^11.0.0',
  '@types/express': '^5.0.0',
  '@types/node': '^24.0.0',
  // The email templates (`*.email.tsx`) are JSX, typed by React's types.
  '@types/react': '^19.2.17',
  'tsc-alias': '^1.8.0',
  tsx: '^4.0.0',
  typescript: '^7.0.2',
  ...TEST_DEV,
  // The E2E suite tags its critical cases for E2E Smoke: test tags are 4.1's.
  vitest: '^4.1.0',
} as const

/**
 * `domains/iam`: entities, use cases and the Nest modules they live in.
 * `drizzle-orm` and `pg` are optional peers of nestjs-database that
 * `packages/database` and the API declare; left out here, the domain would link a
 * second nestjs-database, resolved without them.
 */
export const IAM_DEPENDENCIES = {
  ...DATABASE_DEPENDENCIES,
  ...NEST_PEERS,
  ...ENTITY_PEERS,
  // The peers of nestjs-notifications, nestjs-events, nestjs-i18n,
  // nestjs-oauth and nestjs-server, as the API declares them.
  ...NOTIFICATION_PEERS,
  ...SERVER_PEERS,
  ...STORAGE_PEERS,
  '@aws-sdk/client-eventbridge':
    API_DEPENDENCIES['@aws-sdk/client-eventbridge'],
  zod: '^4.5.0',
} as const

export const WEB_DEPENDENCIES = {
  '@hookform/resolvers': '^5.4.3',
  '@tanstack/react-query': '^5.101.4',
  '@tanstack/react-router': '^1.170.18',
  // Sends a file to the storage, and says how far it is; loaded with the first one.
  axios: '^1.21.0',
  react: '^19.2.7',
  'react-dom': '^19.2.7',
  'react-hook-form': '^7.83.0',
  // The app's own copy: messages in `src/i18n`, read with `useTranslations`.
  // From 4.16 the app's types are registered in `use-intl`, no longer in
  // `use-intl/core`.
  'use-intl': '^4.16.2',
  zod: '^4.5.0',
} as const

export const WEB_DEV = {
  // The E2E suite against a stage (`pnpm test:smoke`, `test:e2e:full`), in a
  // browser: pinned, because the pipeline installs the browser of exactly
  // this version (`playwright install --with-deps chromium`).
  '@playwright/test': '1.65.0',
  '@tailwindcss/vite': '^4.3.3',
  '@tanstack/router-cli': '^1.166.12',
  '@tanstack/router-plugin': '^1.168.23',
  '@testing-library/react': '^16.3.2',
  '@testing-library/user-event': '^14.6.1',
  '@types/react': '^19.2.17',
  '@types/react-dom': '^19.2.3',
  '@vitejs/plugin-react': '^6.0.4',
  '@vitest/coverage-v8': '^4.1.10',
  jsdom: '^29.1.1',
  tailwindcss: '^4.3.3',
  typescript: '^7.0.2',
  vite: '^8.1.5',
  vitest: '^4.1.10',
  // `axe` and `toHaveNoViolations` for the component tests (TST-6).
  'vitest-axe': '0.1.0',
} as const

// This package is typechecked twice, once through the API config and once
// through the web one, so it carries both configs' ambient type libraries:
// `node` for the first, `vite/client` for the second. Neither is imported by
// anything in `src` — they are asked for by `types`, and a missing one stops
// `tsc` at TS2688 before it reads a line of the client registry.
export const OAUTH_CLIENTS_DEV = {
  // \`src/e2e\` — the sign-in every app's E2E suite drives — types against the
  // Playwright the apps pin.
  '@playwright/test': WEB_DEV['@playwright/test'],
  '@types/react': '^19.2.17',
  vite: '^8.1.5',
  ...BACKEND_PACKAGE_DEV,
  // The package tests itself the way a web app does — Vitest in jsdom, with
  // the provider rendered — so it carries the same test tooling, at the same
  // versions, and the React DOM the render needs. React Query is a peer of
  // @turystack/react-testing, whose harness mounts a query cache.
  '@tanstack/react-query': WEB_DEPENDENCIES['@tanstack/react-query'],
  '@testing-library/react': WEB_DEV['@testing-library/react'],
  '@types/react-dom': WEB_DEV['@types/react-dom'],
  '@vitejs/plugin-react': WEB_DEV['@vitejs/plugin-react'],
  '@vitest/coverage-v8': WEB_DEV['@vitest/coverage-v8'],
  jsdom: WEB_DEV.jsdom,
  'react-dom': WEB_DEPENDENCIES['react-dom'],
  vitest: WEB_DEV.vitest,
} as const

export const OAUTH_CLIENTS_PEER = {
  react: '>=19',
} as const

/**
 * \`packages/web-ui\`: what every web app renders the same way. Its pieces
 * are written like an app's components, so they take what an app takes — the
 * same libraries at the same versions, declared, so pnpm links one copy of
 * each for the package and the apps alike — less the router and what asks
 * the API.
 */
export const WEB_UI_DEPENDENCIES = {
  react: WEB_DEPENDENCIES.react,
  'react-dom': WEB_DEPENDENCIES['react-dom'],
  'react-hook-form': WEB_DEPENDENCIES['react-hook-form'],
  'use-intl': WEB_DEPENDENCIES['use-intl'],
  // A peer of @turystack/fields, whose schemas the forms validate with.
  zod: WEB_DEPENDENCIES.zod,
} as const

/** What the package's specs run on. */
export const WEB_UI_PACKAGE_DEV = {
  // Peers of @turystack/react-testing: its harness mounts a query cache, and
  // its `apiFailure` imports axios.
  '@tanstack/react-query': WEB_DEPENDENCIES['@tanstack/react-query'],
  '@testing-library/react': WEB_DEV['@testing-library/react'],
  '@testing-library/user-event': WEB_DEV['@testing-library/user-event'],
  '@types/react': WEB_DEV['@types/react'],
  '@types/react-dom': WEB_DEV['@types/react-dom'],
  '@vitejs/plugin-react': WEB_DEV['@vitejs/plugin-react'],
  '@vitest/coverage-v8': WEB_DEV['@vitest/coverage-v8'],
  axios: WEB_DEPENDENCIES.axios,
  jsdom: WEB_DEV.jsdom,
  'tsc-alias': BACKEND_PACKAGE_DEV['tsc-alias'],
  typescript: WEB_DEV.typescript,
  vite: WEB_DEV.vite,
  vitest: WEB_DEV.vitest,
  'vitest-axe': WEB_DEV['vitest-axe'],
} as const

// `@turystack/exceptions` because the package is born with its catalogue
// (`src/support/<name>.exceptions.ts`), which imports it; `@turystack/entity`
// and `@turystack/query-dsl` because it is born with its aggregate — the
// entity, and the query a list of it reads.
export const DOMAIN_PACKAGES = [
  '@turystack/entity',
  '@turystack/exceptions',
  // `PrefixedIdSchema` types the entity's id; `generateId` writes its mock's.
  '@turystack/fields',
  '@turystack/query-dsl',
] as const

export const DOMAIN_DEV = {
  // The backend tsconfig asks for the `node` types; without them the root
  // `tsc -b` stops at TS2688 before it reads the package.
  '@types/node': '^24.0.0',
  '@vitest/coverage-v8': '^4.0.0',
  // The `build` of a domain: see `BACKEND_PACKAGE_DEV`.
  'tsc-alias': BACKEND_PACKAGE_DEV['tsc-alias'],
  typescript: '^7.0.2',
  vitest: '^4.0.0',
} as const

/**
 * What one generated backend package declares: its own dependencies, and the
 * Turystack packages linked into it. `create` and `add domain` compose the
 * manifests from these, and `generated-imports.test.ts` checks the same sets
 * against what the generated source imports and what the libraries ask for
 * as peers — one table, so the check and the manifest cannot drift.
 */
export type PackageSet = {
  dependencies: Readonly<Record<string, string>>
  devDependencies: Readonly<Record<string, string>>
  turystack: readonly string[]
  turystackDev: readonly string[]
}

const BACKEND_CONFIG = [
  '@turystack/backend-config',
] as const

export const DATABASE_PACKAGE: PackageSet = {
  dependencies: {
    ...DATABASE_PACKAGE_DEPENDENCIES,
    // The required peer of @turystack/nestjs-events, linked above, at the
    // API's version.
    '@aws-sdk/client-eventbridge':
      API_DEPENDENCIES['@aws-sdk/client-eventbridge'],
  },
  devDependencies: {
    // The optional peer of @turystack/nestjs-testing, linked above, one
    // version for the repository.
    '@aws-sdk/client-s3': API_DEPENDENCIES['@aws-sdk/client-s3'],
    ...BACKEND_PACKAGE_DEV,
    ...DATABASE_DEV,
  },
  turystack: DATABASE_TURYSTACK,
  turystackDev: BACKEND_CONFIG,
}

export const IAM_PACKAGE: PackageSet = {
  dependencies: IAM_DEPENDENCIES,
  devDependencies: {
    // The email templates (`*.email.tsx`) are JSX, typed by React's types.
    '@types/react': API_DEV['@types/react'],
    ...BACKEND_PACKAGE_DEV,
    ...TEST_DEV,
  },
  turystack: IAM_TURYSTACK,
  // `withDatabase`: the database cases of its tests.
  turystackDev: [
    ...BACKEND_CONFIG,
    '@turystack/nestjs-testing',
  ],
}

export const AUDIT_LIBRARY = '@turystack/nestjs-audit'

/**
 * An optional peer of nestjs-context: once the audit domain links it, every
 * package that links nestjs-context declares it too, or pnpm copies the
 * library once per peer set and Nest sees two `ContextModule` classes.
 */
export function withAuditPeer(set: PackageSet): PackageSet {
  return {
    ...set,
    turystack: [
      ...set.turystack,
      AUDIT_LIBRARY,
    ],
  }
}

/** `domains/audit`: it reads IAM's events, so it declares what IAM does, and the trail. */
export const AUDIT_PACKAGE: PackageSet = withAuditPeer(IAM_PACKAGE)

export const API_PACKAGE: PackageSet = {
  dependencies: {
    ...API_DEPENDENCIES,
    ...STORAGE_PEERS,
  },
  devDependencies: API_DEV,
  turystack: API_TURYSTACK,
  turystackDev: BACKEND_CONFIG,
}

/** The API's set with what the answers add: the client of the idempotency store, and Lambda's build. */
export function apiPackageOf(features: Features): PackageSet {
  const serverless = features.has('serverless')

  return {
    dependencies: {
      ...API_PACKAGE.dependencies,
      ...(features.has('redis') ? REDIS_PEERS : {}),
    },
    devDependencies: {
      ...API_PACKAGE.devDependencies,
      ...(serverless && {
        esbuild: ESBUILD_VERSION,
      }),
    },
    turystack: [
      ...API_PACKAGE.turystack.filter(
        (name) =>
          name !== '@turystack/nestjs-social-auth' ||
          features.has('sign_in_social'),
      ),
      ...(serverless
        ? [
            '@turystack/nestjs-serverless',
          ]
        : []),
      ...(features.has('audit')
        ? [
            AUDIT_LIBRARY,
          ]
        : []),
      // The Design answers the shipped roles in the reader's language.
      ...(features.has('localized_content')
        ? [
            '@turystack/utils',
          ]
        : []),
    ],
    turystackDev: API_PACKAGE.turystackDev,
  }
}

export const DOMAIN_PACKAGE: PackageSet = {
  dependencies: DOMAIN_DEPENDENCIES,
  devDependencies: DOMAIN_DEV,
  turystack: DOMAIN_PACKAGES,
  turystackDev: BACKEND_CONFIG,
}

/**
 * `packages/events`: the catalogue of the project's events. It re-exports
 * the domains' contracts (and so declares their peers, as IAM does) and writes
 * the AsyncAPI document with `tsx`.
 */
export const EVENTS_PACKAGE: PackageSet = {
  dependencies: IAM_DEPENDENCIES,
  devDependencies: {
    ...BACKEND_PACKAGE_DEV,
    tsx: API_DEV.tsx,
  },
  turystack: IAM_TURYSTACK,
  turystackDev: BACKEND_CONFIG,
}

/**
 * `apps/workers`: the Lambda handlers. The notification handler renders IAM's
 * templates, so it declares what the API declares for them; `sst` and the SSM
 * and STS clients are what `nestjs-events deploy` runs with.
 */
export const WORKERS_PACKAGE: PackageSet = {
  dependencies: {
    ...API_DEPENDENCIES,
  },
  devDependencies: {
    // `pnpm infra:local` (`nestjs-events local`) creates the stack on Floci
    // with these clients, and bundles each handler with esbuild as SST does.
    '@aws-sdk/client-cloudwatch-logs':
      API_DEPENDENCIES['@aws-sdk/client-sesv2'],
    '@aws-sdk/client-iam': API_DEPENDENCIES['@aws-sdk/client-sesv2'],
    // The E2E's handler invoker calls the deployed function (`lambda:Invoke`).
    '@aws-sdk/client-lambda': API_DEPENDENCIES['@aws-sdk/client-sesv2'],
    '@aws-sdk/client-scheduler': API_DEPENDENCIES['@aws-sdk/client-sesv2'],
    '@aws-sdk/client-sqs': API_DEPENDENCIES['@aws-sdk/client-sesv2'],
    '@aws-sdk/client-ssm': API_DEPENDENCIES['@aws-sdk/client-sesv2'],
    '@aws-sdk/client-sts': API_DEPENDENCIES['@aws-sdk/client-sesv2'],
    esbuild: ESBUILD_VERSION,
    ...BACKEND_PACKAGE_DEV,
    ...TEST_DEV,
    '@types/react': API_DEV['@types/react'],
    sst: '^4.0.0',
  },
  // No handler verifies a provider's token, and none takes a file.
  turystack: API_TURYSTACK.filter(
    (name) =>
      name !== '@turystack/nestjs-social-auth' &&
      name !== '@turystack/nestjs-storage',
  ),
  turystackDev: BACKEND_CONFIG,
}
