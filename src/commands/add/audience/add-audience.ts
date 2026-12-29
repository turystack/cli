import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { log, note, outro } from '@clack/prompts'

import { originEnvName } from '../../../workspace/env-names.js'
import {
  formatDirectory,
  resolveBiomeConfig,
} from '../../../workspace/format.js'
import { validateName } from '../../../workspace/names.js'
import { requireWorkspaceRoot } from '../../../workspace/root.js'
import {
  generateSdk,
  installWorkspace,
  regeneratePipeline,
} from '../../../workspace/run.js'
import { step } from '../../../workspace/status.js'
import { resolvePackageSource } from '../../../workspace/turystack.js'
import {
  API_NAME,
  AUTH_APP_NAME,
  BLUEPRINT_APP_NAME,
  PRODUCT_APPS,
} from '../../create/create-workspace.js'
import { viewOf } from '../../create/questions/answers.js'
import { featuresOf } from '../../create/questions/features.js'
import { readAnswers, recordApp } from '../../create/questions/file.js'
import { INFRA_FILE } from '../../create/templates/infra.js'
import { PIPELINE_FILE } from '../../create/templates/pipeline.js'
import { WORKERS_APP_NAME } from '../../create/templates/workers.js'
import { audienceCopyOf } from './audience-copy.js'
import type { AddAudienceOptions } from './types.js'
import { type AudiencePlan, planAudience } from './write-audience.js'

const CLI_DIRECTORY = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../..',
)

const LOCAL_ROOT_MARKER = 'react-ui/package.json'

/**
 * The names every repository gives to something else: what `create` always
 * writes, and `support` and `test`, folders of the API's E2E suite.
 */
export const RESERVED_AUDIENCES = new Set<string>([
  API_NAME,
  AUTH_APP_NAME,
  BLUEPRINT_APP_NAME,
  'support',
  'test',
  WORKERS_APP_NAME,
  ...PRODUCT_APPS.map((app) => app.name),
])

/** Why a name already taken cannot be added. */
export function reservedReason(name: string): string | undefined {
  return RESERVED_AUDIENCES.has(name)
    ? `\`${name}\` already exists: every repository uses that name.`
    : undefined
}

function summaryOf(
  name: string,
  plan: AudiencePlan,
  pipelineGenerated: boolean,
): string {
  const variable = originEnvName(name)
  const site = plan.appDirectory
    ? [
        `App        ${plan.appDirectory}  ·  ${plan.scope}/${name}`,
        `Origin     ${plan.origin}  ·  ${variable} in .env and apps/${AUTH_APP_NAME}/.env`,
        `Locales    ${plan.locales.join(' · ')} (base ${plan.baseLocale})`,
        `Pipeline   ${
          pipelineGenerated
            ? `${PIPELINE_FILE} · unit tests and build · workflows regenerated`
            : `${PIPELINE_FILE} · run pnpm pipeline:generate after the install to render the workflows`
        }`,
        `Infra      ${INFRA_FILE} · its site on CloudFront, ${variable} in each stage's SSM`,
      ]
    : []

  return [
    `Surface    /api/v1/${name}  ·  its own OpenAPI document`,
    `Clients    ${[
      ...new Set([
        ...(plan.appDirectory
          ? [
              name,
            ]
          : []),
        ...(plan.nativeClient
          ? [
              `${plan.nativeClient} (native)`,
            ]
          : []),
      ]),
    ].join(' · ')}  ·  packages/oauth-clients`,
    `Permissions ${plan.namespace}:*${plan.namespaceExists ? '  ·  already in the catalogue' : '  ·  its profile pair added to the catalogue'}`,
    `Contract   profile and sign-out, registered in apps/${API_NAME}/src/contract/contract.ts`,
    ...site,
  ].join('\n')
}

export async function runAddAudience(
  options: AddAudienceOptions,
): Promise<void> {
  const { detail, name } = options

  validateName(name, 'Audience name')

  const reserved = reservedReason(name)

  if (reserved) {
    throw new Error(reserved)
  }

  const root = await requireWorkspaceRoot(options.workingDirectory)
  const answers = await readAnswers(root)
  const { localRoot, registry } = await resolvePackageSource(
    LOCAL_ROOT_MARKER,
    options.localRoot,
  )
  const plan = await planAudience({
    detail,
    features: featuresOf(answers),
    localRoot,
    name,
    permissions: options.permissions,
    registry,
    root,
  })
  const { scope } = plan
  const api = resolve(root, `apps/${API_NAME}`)
  const iam = resolve(root, 'domains/iam')

  await step(
    {
      done: `Audience ${name} created`,
      failed: 'Could not create the audience',
      start: `Creating the ${name} audience`,
    },
    async () => {
      await plan.write()
      await recordApp(root, name, detail)
    },
  )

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
      done: 'Audience formatted',
      failed: 'Could not format the audience',
      start: 'Formatting with Biome',
    },
    async () => {
      if (plan.appDirectory) {
        const app = resolve(root, plan.appDirectory)

        await formatDirectory(
          app,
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

      // The client registry was just edited, and its keys are sorted.
      const clients = resolve(root, 'packages/oauth-clients')

      await formatDirectory(
        clients,
        await resolveBiomeConfig(
          clients,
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
      await formatDirectory(
        api,
        await resolveBiomeConfig(
          api,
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
      // The catalogue and the permission schema's enum were just edited, and
      // their keys are sorted.
      await formatDirectory(
        iam,
        await resolveBiomeConfig(
          iam,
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
    },
  )

  // The new app imports from its `~sdk`, which the contract just gained the
  // routes for. Without an install it is `pnpm build` that writes it.
  if (options.install) {
    await step(
      {
        done: 'SDK and blueprint references generated',
        failed: 'Could not generate the SDK',
        start:
          'Generating each frontend SDK and the blueprint API Reference and events from the contract',
      },
      () => generateSdk(root),
    )
  }

  // An audience only an app reaches changes no workflow: no site, no job.
  const pipelineGenerated = plan.appDirectory
    ? await step(
        {
          done: 'Pipeline regenerated',
          failed: 'Could not regenerate the pipeline',
          start: 'Rendering .github/workflows from pipeline/pipeline.ts',
        },
        () => regeneratePipeline(root),
      )
    : false

  note(summaryOf(name, plan, pipelineGenerated), 'Audience created')

  if (plan.nativeClient) {
    log.warn(
      audienceCopyOf(viewOf(answers).get('conversation_locale')).nativePending,
    )
  }

  const ready = plan.appDirectory
    ? `pnpm --filter ./${plan.appDirectory} dev`
    : 'pnpm dev'

  outro(
    options.install
      ? ready
      : `pnpm install && pnpm api:generate && ${ready}  —  until then nothing is linked and no SDK is generated.`,
  )
}
