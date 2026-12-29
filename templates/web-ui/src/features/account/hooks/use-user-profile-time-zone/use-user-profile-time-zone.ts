import { useLocaleSwitch } from '@turystack/react-i18n'
import { useEffect } from 'react'

/**
 * Once signed in, every date on screen is shown in the zone the profile holds
 * — the one the person picked, or the browser's when the account opened — and follows it
 * when they change it: the app hands the saved profile's zone back down.
 * `undefined` while the profile is on its way keeps the browser's zone.
 */
export function useUserProfileTimeZone(zone: string | undefined): void {
  const { adoptTimeZone } = useLocaleSwitch()

  useEffect(() => {
    if (zone !== undefined) {
      adoptTimeZone(zone)
    }
  }, [
    adoptTimeZone,
    zone,
  ])
}
