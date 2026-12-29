/**
 * The zone this browser runs in, as an IANA name — or nothing, when the
 * browser does not know (an empty answer, or `Etc/Unknown`). It is a hint:
 * an account created here is stored with it, and in UTC when none came or the
 * API cannot read it.
 */
export function browserTimeZone(): string | undefined {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone

  return zone && zone !== 'Etc/Unknown' ? zone : undefined
}
