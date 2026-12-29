import type { BasePermission } from '@/register.js'

/**
 * The part of a catalogue a person decides on. What every role gives (the
 * person's own account) is not a choice, so no role screen lists it, counts
 * it or offers it. A key the API says nothing about is a choice.
 */
export function chosenPermissionsOf<Permission extends BasePermission>(
  catalogue: readonly Permission[],
): Permission[] {
  return catalogue.filter((permission) => !permission.is_always_granted)
}

/**
 * The keys of a role without the ones every role gives: what its count says.
 * A key the catalogue does not list stays.
 */
export function chosenKeysOf<Key extends string>(
  granted: readonly Key[],
  catalogue: readonly BasePermission[],
): Key[] {
  const automatic = new Set(
    catalogue
      .filter((permission) => permission.is_always_granted)
      .map(({ key }) => key),
  )

  return granted.filter((key) => !automatic.has(key))
}
