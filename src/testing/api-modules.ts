import type { GeneratedFiles } from '../workspace/fs.js'

/** The root module of a generated API and every module it imports, as one source. */
export function apiModulesOf(files: GeneratedFiles): string {
  return Object.entries(files)
    .filter(([path]) => /src\/(?:app\.module|modules\/.+)\.ts$/u.test(path))
    .map(([, source]) => source)
    .join('\n')
}
