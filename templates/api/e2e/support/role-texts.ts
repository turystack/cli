// turystack:file-if content_inputs
import { CONTENT_LOCALES } from '__SCOPE__/database'

/** A role's words as a request writes them: the same name in every language, and no description. */
export function roleTexts(name: string) {
  return {
    description: null,
    name: Object.fromEntries(
      CONTENT_LOCALES.map((locale) => [
        locale,
        name,
      ]),
    ),
  }
}
