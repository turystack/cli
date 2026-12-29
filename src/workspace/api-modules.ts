import { pascalCase } from './names.js'

// turystack-proof:pattern-data — this file emits and edits source text, so the
// code it contains is data, not this project's own.

/** The API's root module: it imports modules, registers and configures nothing (`PRJ-23`). */
export const APP_MODULE = 'src/app.module.ts'

/** The root of an API on Lambda run in one process: the audiences over `AppModule`. */
export const SERVER_MODULE = 'src/modules/platform/server.module.ts'

/** The end of a root module's `imports`, where a domain's or a library's module goes. */
export const MODULES_MARKER = '// turystack:modules'

/** The end of the audiences in a root module's `imports`. */
export const AUDIENCE_MODULES_MARKER = '// turystack:audience-modules'

export type ApiModuleKind = 'audiences' | 'domains' | 'platform'

const SUFFIX: Record<ApiModuleKind, string> = {
  audiences: 'AudienceModule',
  domains: 'DomainModule',
  platform: 'PlatformModule',
}

/** A name whose capitals its words do not say. */
const CLASS_NAMES: Record<string, string> = {
  oauth: 'OAuth',
}

export type ApiModule = {
  className: string
  /** Under the API's directory. */
  file: string
  /** As another file of the API imports it. */
  specifier: string
}

/** One module of the API, by its folder: an audience, a domain or a configured library. */
export function apiModuleOf(kind: ApiModuleKind, name: string): ApiModule {
  return {
    className: `${CLASS_NAMES[name] ?? pascalCase(name)}${SUFFIX[kind]}`,
    file: `src/modules/${kind}/${name}.module.ts`,
    specifier: `@/modules/${kind}/${name}.module.js`,
  }
}

/** Every flow and step of `domains/~orchestration`. */
export const ORCHESTRATION_MODULE: ApiModule = {
  ...apiModuleOf('domains', 'orchestration'),
  className: 'OrchestrationModule',
}

export type ControllerImport = [
  className: string,
  path: string,
]

/** The controllers of one audience, registered in a module of its own. */
export function renderAudienceModule(
  audience: string,
  controllers: readonly ControllerImport[],
): string {
  return `import { Module } from '@nestjs/common'

${controllers.map(([className, path]) => `import { ${className} } from '@/controllers/${path}.js'`).join('\n')}

@Module({
  controllers: [
${controllers.map(([className]) => `    ${className},`).join('\n')}
  ],
})
export class ${apiModuleOf('audiences', audience).className} {}
`
}

/** A configured library: `imports` are the file's own, `registration` the entries of the module's. */
export function renderPlatformModule(
  name: string,
  imports: readonly string[],
  registration: string,
): string {
  return `import { Module } from '@nestjs/common'
${imports.join('\n')}

@Module({
  imports: [
${registration}
  ],
})
export class ${apiModuleOf('platform', name).className} {}
`
}

/** Whether the root module already imports `module`. */
export function registersModule(source: string, module: ApiModule): boolean {
  return source.includes(`'${module.specifier}'`)
}

/** The root module with one more module, its import in Biome's order — or why it cannot be. */
export function registerModule(
  source: string,
  module: ApiModule,
  marker: string,
):
  | {
      problem: string
    }
  | {
      source: string
    } {
  const registered = registersModule(source, module)

  if (registered) {
    return {
      source,
    }
  }

  const entry = new RegExp(`^([ \\t]*)${marker}\\b.*$`, 'mu').exec(source)

  if (!entry) {
    return {
      problem: `${marker} — the end of the module's \`imports\`, where ${module.className} goes`,
    }
  }

  const imports = [
    ...source.matchAll(/^import \{[^}]*\} from '(@\/modules\/[^']+)'\n/gmu),
  ]
  const following = imports.find(
    ([, specifier]) => (specifier ?? '') > module.specifier,
  )
  const last = imports.at(-1)
  const position = following
    ? following.index
    : last
      ? last.index + last[0].length
      : undefined

  if (position === undefined) {
    return {
      problem: `no import from '@/modules/…', which ${module.className}'s goes beside`,
    }
  }

  const line = `import { ${module.className} } from '${module.specifier}'\n`

  return {
    source: `${source.slice(0, position)}${line}${source.slice(position, entry.index)}${entry[1] ?? ''}${module.className},\n${source.slice(entry.index)}`,
  }
}
