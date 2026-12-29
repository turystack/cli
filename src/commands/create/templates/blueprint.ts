import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import type { GeneratedFiles } from '../../../workspace/fs.js'
import { titleCase, workspaceScope } from '../../../workspace/names.js'
import { portlessScripts } from '../../../workspace/portless.js'
import type { Features } from '../questions/features.js'
import { templateSources } from './template-sources.js'
import { renderManifest } from './tsconfig.js'

/**
 * The blueprint app ships as a real Next + Nextra project in `templates/blueprint`,
 * not as source text in this file: it is forty-odd files of TSX, CSS, MDX, SVG and
 * scripts, and as a folder it can be type-checked and built like any app.
 * Only the tokens below change between projects.
 */
export const BLUEPRINT_TEMPLATE_DIRECTORY = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../../templates/blueprint',
)

/**
 * npm drops a `.gitignore` from a published package, so the template keeps it
 * without the dot and the generator puts the dot back.
 */
const RENAMED: Record<string, string> = {
  gitignore: '.gitignore',
}

export type BlueprintContext = {
  features: Features
  /** Origin of the API the Design page talks to (`DESIGN_API_URL`). */
  apiUrl: string
  /** `BLUEPRINT_SESSION_SECRET` of the generated `.env`. */
  sessionSecret: string
  /** `BLUEPRINT_PASSWORD` of the generated `.env`. */
  blueprintPassword: string
  /** Turystack packages the blueprint app depends on, already resolved to specs. */
  devDependencies: Record<string, string>
  project: string
}

export function generateBlueprintFiles(
  context: BlueprintContext,
): GeneratedFiles {
  const tokens: Record<string, string> = {
    __API_URL__: context.apiUrl,
    // Whose app the people of the product use, and where a team is managed.
    __PERSON_AUDIENCE__: context.features.has('company')
      ? 'console'
      : 'customer',
    __PROJECT__: context.project,
    __PROJECT_TITLE__: titleCase(context.project),
    __SCOPE__: workspaceScope(context.project),
    // Read inside backticks: each application's own is one code of the cell.
    __TEAM_AUDIENCE__: context.features.has('company')
      ? 'console` · `backoffice'
      : 'backoffice',
  }
  const files: GeneratedFiles = Object.fromEntries(
    Object.entries(
      templateSources(BLUEPRINT_TEMPLATE_DIRECTORY, tokens, context.features),
    ).map(([name, source]) => [
      RENAMED[name] ?? name,
      source,
    ]),
  )

  const manifest = JSON.parse(files['package.json'] ?? '{}') as {
    devDependencies?: Record<string, string>
    scripts?: Record<string, string>
  }
  const behindPortless = portlessScripts(
    'blueprint',
    context.project,
    'next dev -H 127.0.0.1',
  )

  files['package.json'] = renderManifest({
    ...manifest,
    devDependencies: {
      ...manifest.devDependencies,
      ...context.devDependencies,
    },
    portless: behindPortless.portless,
    scripts: {
      ...behindPortless.scripts,
      ...manifest.scripts,
    },
  })
  files['.env'] =
    `# Gerado pelo turystack create. Fica fora do git (.gitignore).
BLUEPRINT_PASSWORD=${context.blueprintPassword}
BLUEPRINT_SESSION_SECRET=${context.sessionSecret}
`

  return files
}
