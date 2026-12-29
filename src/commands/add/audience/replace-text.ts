/**
 * Replaces a text every template holds, all of its occurrences. A template
 * that no longer holds it is a mistake of this CLI, said by name instead of
 * writing an app that is half what was asked for.
 */
export function replaceText(
  source: string,
  before: string,
  after: string,
): string {
  if (!source.includes(before)) {
    throw new Error(`The template no longer holds: ${before}`)
  }

  return source.replaceAll(before, () => after)
}

export function replaceTexts(
  source: string,
  replacements: readonly (readonly [
    string,
    string,
  ])[],
): string {
  return replacements.reduce(
    (text, [before, after]) => replaceText(text, before, after),
    source,
  )
}
