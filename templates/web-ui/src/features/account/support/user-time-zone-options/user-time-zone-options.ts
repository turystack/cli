import { apiExceptionOf } from '@turystack/react-i18n'
import { keyBy } from '@turystack/utils'

import type { UserTimeZoneOption } from '@/features/account/support/user-time-zone-options/user-time-zone-options.types.js'

/** Every zone the runtime lists, by the spelling a person might type it in. */
function listedTimeZones(): Map<string, string> {
  return keyBy(
    [
      ...Intl.supportedValuesOf('timeZone'),
      'UTC',
    ],
    (zone) => zone.toLowerCase(),
  )
}

/**
 * The zones a person picks from — each once. The one the profile holds is
 * matched to the runtime's spelling without regard to case, and added only
 * when the runtime does not list it (an alias another runtime stored), so it
 * stays selectable without appearing twice.
 */
export function userTimeZoneOptions(
  current?: string | null,
): UserTimeZoneOption[] {
  const zones = listedTimeZones()

  const listed = current ? zones.has(current.toLowerCase()) : true

  if (!listed && current) {
    zones.set(current.toLowerCase(), current)
  }

  return [
    ...zones.values(),
  ]
    .sort()
    .map((zone) => ({
      label: zone.replaceAll('_', ' '),
      value: zone,
    }))
}

/** The spelling of `current` the options carry, so the field shows it selected. */
export function listedTimeZoneSpelling(current?: string | null): string | null {
  if (!current) {
    return null
  }

  return listedTimeZones().get(current.toLowerCase()) ?? current
}

/**
 * Whether the API refused the zone itself — the stable field code
 * `invalid_time_zone` among the validation errors — rather than the request.
 */
export function refusesTheTimeZone(error: unknown): boolean {
  const exception = apiExceptionOf(error)

  if (!exception) {
    return false
  }

  const errors: unknown = exception.metadata?.errors

  // A list of field errors, or nothing: one shape to read either way.
  const listedErrors: unknown[] = [
    errors ?? [],
  ].flat()

  return listedErrors.some(
    (item: unknown) =>
      typeof item === 'object' &&
      item !== null &&
      'code' in item &&
      item.code === 'invalid_time_zone',
  )
}
