import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { note, outro } from '@clack/prompts'

import { blueprintDirectory } from '../../../workspace/blueprint.js'
import {
  DATABASE_SCHEMA,
  databaseSchemaFile,
  readDatabaseSchema,
} from '../../../workspace/database-schema.js'
import {
  formatDirectory,
  resolveBiomeConfig,
} from '../../../workspace/format.js'
import {
  assertDirectoryAvailable,
  exists,
  writeFiles,
} from '../../../workspace/fs.js'
import {
  declaredIdPrefixes,
  invalidIdPrefix,
} from '../../../workspace/id-prefix.js'
import {
  isSupportedLocale,
  listWebApps,
  readAppLocales,
} from '../../../workspace/locales.js'
import { registerProject } from '../../../workspace/manifest.js'
import {
  findMissingMarkers,
  insertBefore,
  type MarkerCheck,
} from '../../../workspace/markers.js'
import { validateName, workspaceScope } from '../../../workspace/names.js'
import {
  readWorkspaceName,
  requireWorkspaceRoot,
} from '../../../workspace/root.js'
import {
  installWorkspace,
  regeneratePipeline,
  runCommand,
} from '../../../workspace/run.js'
import { step } from '../../../workspace/status.js'
import {
  resolvePackageSource,
  turystackSpecs,
} from '../../../workspace/turystack.js'
import { DOMAIN_PACKAGE } from '../../create/dependencies.js'
import {
  domainMessages,
  isReservedNamespace,
  namespaceRegistration,
  RESERVED_NAMESPACES,
  renderNamespaceFile,
} from '../../create/templates/i18n.js'
import {
  PIPELINE_DOMAINS_MARKER,
  PIPELINE_FILE,
  pipelineDomainEntry,
} from '../../create/templates/pipeline.js'
import {
  ORCHESTRATION_DIRECTORY,
  ORCHESTRATION_NAME,
} from '../flow/flow-template.js'
import {
  checkDomainCode,
  registerDomainCode,
  resolveDomainCode,
} from './domain-code.js'
import { generateDomainFiles } from './domain-template.js'
import type { AddDomainOptions } from './types.js'

const CLI_DIRECTORY = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../..',
)

const LOCAL_ROOT_MARKER = 'entity/package.json'

const IMPORTS_MARKER = '// turystack:i18n-imports'
const NAMESPACES_MARKER = '  // turystack:i18n-namespaces'

/**
 * Everything `addDomainNamespace` would need in one app and does not find:
 * a locale the CLI cannot write the domain's words in, a locale barrel, or a
 * marker inside one. Empty when the app can take the namespace.
 */
export async function checkDomainNamespace(app: string): Promise<string[]> {
  const found = await readAppLocales(app)

  if (!found) {
    return []
  }

  const problems = found.unsupported.map(
    (locale) =>
      `${resolve(app, 'src/i18n')}: declares ${locale}, which the CLI has no translations for — add the namespace by hand`,
  )
  const checks: MarkerCheck[] = found.locales.flatMap((locale) => {
    const barrel = resolve(app, `src/i18n/${locale}/index.ts`)

    return [
      {
        marker: IMPORTS_MARKER,
        path: barrel,
      },
      {
        marker: NAMESPACES_MARKER,
        path: barrel,
      },
    ]
  })

  return [
    ...problems,
    ...(await findMissingMarkers(checks)),
  ]
}

/**
 * Gives every web app a namespace for the domain, in every locale it ships,
 * and registers it in each locale's barrel.
 *
 * The namespace starts with the words for `<domain>.not_found` — the code
 * every module of `createExceptions` raises, listed or not — so a reader in
 * any locale gets their own language for it from the first day, and
 * `errorText` finds the rest under `<domain>.errors.<name>` as the catalogue
 * grows. An app that already has the namespace keeps it.
 */
export async function addDomainNamespace(
  app: string,
  domain: string,
): Promise<boolean> {
  // The namespace is the catalogue's prefix, which `errorText` reads off the
  // code: snake_case, so the `order-item` domain's is `order_item`.
  const name = domain.replaceAll('-', '_')
  const found = await readAppLocales(app)

  if (!found) {
    return false
  }

  for (const locale of found.locales.filter(isSupportedLocale)) {
    const file = resolve(app, `src/i18n/${locale}/${name}/index.ts`)

    const namespaceExists = await exists(file)

    if (!namespaceExists) {
      await writeFiles(app, {
        [`src/i18n/${locale}/${name}/index.ts`]: renderNamespaceFile({
          baseLocale: found.baseLocale,
          locale,
          messages: domainMessages(locale),
          namespace: name,
        }),
      })
    }

    const barrel = resolve(app, `src/i18n/${locale}/index.ts`)
    const registration = namespaceRegistration(name)

    await insertBefore(
      barrel,
      IMPORTS_MARKER,
      registration.import,
      `the ${name} namespace`,
    )
    // Formatting joins the new import to the others: the blank line that
    // separates them from the code goes below the marker.
    await writeFile(
      barrel,
      (await readFile(barrel, 'utf8')).replace(
        `${IMPORTS_MARKER}\nexport`,
        `${IMPORTS_MARKER}\n\nexport`,
      ),
      'utf8',
    )
    await insertBefore(
      barrel,
      NAMESPACES_MARKER,
      registration.key,
      `the ${name} namespace`,
    )
  }

  return true
}

const DOCS_SCRIPT = 'scripts/new.ts'
const DOCS_MARKER = '// turystack:domains'
const PREFIX = /^[A-Z][A-Z0-9]*$/

/**
 * The id prefix of a domain's rules in the blueprint when none is given: the
 * initials of a compound name, the first three letters of a single word —
 * `iam` → `IAM`, `billing` → `BIL`, `data-transfer` → `DT`.
 */
export function domainPrefix(name: string): string {
  const words = name.split('-').filter(Boolean)
  const letters =
    words.length > 1
      ? words.map((word) => word[0]).join('')
      : (words[0] ?? '').slice(0, 3)

  return letters.replace(/[^a-z0-9]/g, '').toUpperCase()
}

/** Whether the domain already has its folder in Domains and in Data Modelling. */
export async function docsDomainPages(
  root: string,
  name: string,
): Promise<
  [
    boolean,
    boolean,
  ]
> {
  const blueprint = resolve(root, await blueprintDirectory(root))

  return [
    await exists(resolve(blueprint, `content/domains/${name}`)),
    await exists(resolve(blueprint, `content/data-modelling/${name}`)),
  ]
}

/**
 * Everything `docs:new-domain` would trip on, checked before the command
 * writes anything: the pages already there, a sidebar without its marker, a
 * Node too old for the script. Empty when the repository has no blueprint —
 * the domain is then only a package.
 */
export async function checkDocsDomain(
  root: string,
  name: string,
  prefix: string,
): Promise<string[]> {
  const folder = await blueprintDirectory(root)
  const blueprint = resolve(root, folder)
  const docsScriptExists = await exists(resolve(blueprint, DOCS_SCRIPT))

  if (!docsScriptExists) {
    return []
  }

  const problems: string[] = []

  const wellFormedPrefix = PREFIX.test(prefix)

  if (!wellFormedPrefix) {
    problems.push(
      `--prefix ${prefix}: uppercase letters and digits, starting with a letter (IAM, BIL)`,
    )
  }

  const [major = 0, minor = 0] = process.versions.node.split('.').map(Number)

  if (major < 22 || (major === 22 && minor < 18)) {
    problems.push(
      `${folder} runs its scripts as TypeScript and needs Node 22.18+; this is ${process.versions.node}`,
    )
  }

  // A domain in Domains is already documented (the template ships
  // IAM's pages) and add domain leaves its pages alone. Its Data Modelling
  // group is born with its first entity, so tables with no domain
  // page is the half-written state nothing should paper over.
  const [inDomains, inModelling] = await docsDomainPages(root, name)

  if (!inDomains && inModelling) {
    problems.push(
      `${resolve(blueprint, `content/data-modelling/${name}`)}: exists without its domain in content/domains — finish or remove it by hand`,
    )
  }

  problems.push(
    ...(await findMissingMarkers(
      [
        'domains',
        'data-modelling',
      ].map((tab) => ({
        marker: DOCS_MARKER,
        path: resolve(blueprint, `content/${tab}/_meta.ts`),
      })),
    )),
  )

  return problems
}

/**
 * A domain named like a namespace the CLI writes itself would be merged into
 * it: `add domain app` used to add `{ errors: {} }` under the app's own
 * copy and report success. A domain named like a library's error prefix
 * (`database`, `http`, `rate-limit`) would share a namespace with the
 * library's codes, so it is refused too.
 */
export function assertDomainName(name: string): void {
  validateName(name, 'Domain name')

  if (name === ORCHESTRATION_NAME) {
    throw new Error(
      `"${name}" is reserved: it names ${ORCHESTRATION_DIRECTORY}, the package of what crosses domains (turystack add flow). Choose another domain name.`,
    )
  }

  const reserved = isReservedNamespace(name)

  if (reserved) {
    throw new Error(
      `"${name}" is reserved: it names a namespace the CLI writes into every web app or the error codes of a Turystack library (${RESERVED_NAMESPACES.join(', ')}). Choose another domain name.`,
    )
  }
}

/**
 * A domain cannot share its folder name with an app or a package: CI names a
 * per-project job by the folder alone (\`Unit Tests · billing\`), and
 * \`turystack-pipeline\` refuses two projects whose jobs would carry one
 * name. Refused here, before anything is written, instead of after.
 */
export async function assertNoProjectNamed(
  root: string,
  name: string,
): Promise<void> {
  const taken = []

  for (const group of [
    'apps',
    'packages',
  ]) {
    if (await exists(resolve(root, group, name))) {
      taken.push(`${group}/${name}`)
    }
  }

  if (taken.length > 0) {
    throw new Error(
      `${taken.join(' and ')} already exist${taken.length === 1 ? 's' : ''}: a domain named ${name} would share its CI jobs' names (Unit Tests · ${name}) — pick another name.`,
    )
  }
}

export async function runAddDomain(options: AddDomainOptions): Promise<void> {
  assertDomainName(options.name)
  validateName(options.entity, 'Entity name')

  const invalidPrefix = invalidIdPrefix(options.idPrefix)

  if (invalidPrefix) {
    throw new Error(`--id-prefix ${options.idPrefix}: ${invalidPrefix}`)
  }

  const root = await requireWorkspaceRoot(options.workingDirectory)
  const scope = workspaceScope(await readWorkspaceName(root))
  const directory = `domains/${options.name}`
  const target = resolve(root, directory)

  await assertDirectoryAvailable(target)
  await assertNoProjectNamed(root, options.name)

  // The domain's 3-letter code (`gate:domain-codes`, PRJ-17): `--code`, or the
  // rule id prefix lowercased. Refused before anything is written.
  const codePrefix = options.prefix ?? domainPrefix(options.name)
  const code = resolveDomainCode(codePrefix, options.code)

  if (code === undefined) {
    throw new Error(
      `The domain needs --code <abc>: the rule id prefix ${codePrefix} is not three letters, so it names no domain code (turystack.domainCodes in the root package.json — three lowercase letters, not eml or trl). Nothing was written.`,
    )
  }

  const codeProblems = await checkDomainCode(root, options.name, code)

  if (codeProblems.length > 0) {
    throw new Error(
      [
        `Nothing was written: the domain code ${code} cannot be declared.`,
        ...codeProblems.map((problem) => `  ${problem}`),
      ].join('\n'),
    )
  }

  // Every file this command edits is checked before any is written: a marker
  // missing from the last app used to fail after the package and the first
  // apps' namespaces existed, and the next run stopped at "not empty".
  const problems: string[] = []
  const solution = resolve(root, 'tsconfig.json')

  try {
    JSON.parse(await readFile(solution, 'utf8'))
  } catch {
    problems.push(
      `${solution}: not found or not JSON — the package is registered there`,
    )
  }

  for (const app of await listWebApps(root)) {
    problems.push(...(await checkDomainNamespace(app)))
  }

  // Two tables with one prefix refuse to boot (`materializeSchema`): the
  // prefix is checked against every table the schema already keys.
  const schema = await readDatabaseSchema(root)
  const prefixOwner = schema
    ? declaredIdPrefixes(schema).get(options.idPrefix)
    : undefined

  if (prefixOwner) {
    problems.push(
      `${DATABASE_SCHEMA}: the id prefix ${options.idPrefix} already keys ${prefixOwner} — choose another --id-prefix`,
    )
  }

  const pipeline = resolve(root, PIPELINE_FILE)

  problems.push(
    ...(await findMissingMarkers([
      {
        marker: PIPELINE_DOMAINS_MARKER,
        path: pipeline,
      },
    ])),
  )

  const prefix = options.prefix ?? domainPrefix(options.name)
  const blueprint = await blueprintDirectory(root)
  const docsScript = `${blueprint}/${DOCS_SCRIPT}`
  const hasDocs = await exists(resolve(root, docsScript))
  const [documented] = await docsDomainPages(root, options.name)
  const docs = hasDocs && !documented

  problems.push(...(await checkDocsDomain(root, options.name, prefix)))

  if (problems.length > 0) {
    throw new Error(
      [
        'Nothing was written: these files are missing what add domain edits.',
        ...problems.map((problem) => `  ${problem}`),
        'Restore the marker comments (or the barrels), then run it again.',
      ].join('\n'),
    )
  }

  const { localRoot, registry } = await resolvePackageSource(
    LOCAL_ROOT_MARKER,
    options.localRoot,
  )

  await step(
    {
      done: `Domain created at ${directory}`,
      failed: 'Could not create the domain package',
      start: `Creating ${directory}`,
    },
    async () => {
      await mkdir(target, {
        recursive: true,
      })
      await writeFiles(
        target,
        generateDomainFiles({
          dependencies: {
            // The catalogue is a workspace package, so the domain reaches it by
            // name rather than by a relative path out of its own folder.
            ...DOMAIN_PACKAGE.dependencies,
            ...turystackSpecs(
              target,
              localRoot,
              [
                ...DOMAIN_PACKAGE.turystack,
              ],
              registry,
            ),
          },
          devDependencies: {
            ...DOMAIN_PACKAGE.devDependencies,
            ...turystackSpecs(
              target,
              localRoot,
              [
                ...DOMAIN_PACKAGE.turystackDev,
              ],
              registry,
            ),
          },
          options,
          scope,
        }),
      )
      await registerProject(root, `./${directory}/tsconfig.build.json`)
      await registerDomainCode(root, options.name, code)
      // Its Unit Tests, in the pipeline, on the declared services. It is born
      // with no repository; the first one brings its database cases and the
      // config's global setup (TST-10, gate domain-database-tests).
      await insertBefore(
        pipeline,
        PIPELINE_DOMAINS_MARKER,
        pipelineDomainEntry(options.name),
        'the domain',
      )
    },
  )

  const webApps: string[] = []

  await step(
    {
      done: 'Namespace added to every web app',
      failed: 'Could not add the domain namespace',
      start: `Adding the ${options.name} namespace to src/i18n`,
    },
    async () => {
      for (const app of await listWebApps(root)) {
        const namespaceAdded = await addDomainNamespace(app, options.name)

        if (namespaceAdded) {
          webApps.push(app)
        }
      }
    },
  )

  if (docs) {
    await step(
      {
        done: 'Docs pages created',
        failed: 'Could not create the docs pages',
        start: `Adding ${options.name} to ${blueprint}`,
      },
      () =>
        runCommand(
          process.execPath,
          [
            docsScript,
            'domain',
            options.name,
            prefix,
          ],
          root,
          'docs:new-domain',
        ),
    )
  }

  if (options.install) {
    await step(
      {
        done: 'Workspace linked',
        failed: 'Dependency installation failed',
        start: 'Linking the workspace with pnpm',
      },
      () => installWorkspace(root),
    )
  }

  await step(
    {
      done: 'Domain formatted',
      failed: 'Could not format the domain package',
      start: 'Formatting with Biome',
    },
    async () => {
      await formatDirectory(
        target,
        await resolveBiomeConfig(
          target,
          root,
          localRoot,
          CLI_DIRECTORY,
          'backend',
        ),
        {
          kind: 'backend',
          scope,
        },
      )

      // Only `src/i18n` of each app: the barrels just edited, and nothing the
      // command did not touch.
      for (const app of webApps) {
        await formatDirectory(
          resolve(app, 'src/i18n'),
          await resolveBiomeConfig(
            app,
            root,
            localRoot,
            CLI_DIRECTORY,
            'frontend',
          ),
          {
            kind: 'frontend',
            scope,
          },
        )
      }
    },
  )

  const pipelineGenerated = await step(
    {
      done: 'Pipeline regenerated',
      failed: 'Could not regenerate the pipeline',
      start: 'Rendering .github/workflows from pipeline/pipeline.ts',
    },
    () => regeneratePipeline(root),
  )

  note(
    [
      `Package    ${scope}/${options.name}`,
      `Location   ${directory}`,
      `Entity     src/entities/${options.entity}/ — schema, types, entity, mock, index`,
      `Id         ${options.idPrefix}_… — key its table with schema.id('${options.idPrefix}') in ${databaseSchemaFile(options.name)}`,
      'Build      registered in the root tsconfig solution',
      `Code       ${code} — turystack.domainCodes in the root package.json (names its workers' AWS resources)`,
      `Messages   ${
        webApps.length > 0
          ? `src/i18n/<locale>/${options.name} in ${webApps.map((app) => basename(app)).join(' · ')}`
          : 'no web app with src/i18n'
      }`,
      `Docs       ${
        docs
          ? `${blueprint}/content/domains/${options.name} · prefix ${prefix} — Data Modelling opens with its first entity`
          : documented
            ? `${blueprint} already documents ${options.name} — pages left as they are`
            : 'no blueprint'
      }`,
      `Pipeline   ${
        pipelineGenerated
          ? `${PIPELINE_FILE} · Unit Tests · workflows regenerated`
          : `${PIPELINE_FILE} · run pnpm install && pnpm pipeline:generate to render the workflows`
      }`,
    ].join('\n'),
    'Domain created',
  )

  outro(
    `Next: model it — the columns of ${directory}/src/entities/${options.entity}/${options.entity}.schema.ts, its table in ${databaseSchemaFile(options.name)} keyed by schema.id('${options.idPrefix}') and spread in ${databaseSchemaFile('database')}, then its entity and the table registration in src/database.tables.ts, then use cases; another aggregate is another folder under src/entities/; the routes go in the .controller.contract.ts beside each controller of apps/api.`,
  )
}
