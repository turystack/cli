import { useEffect, useRef } from 'react'

/**
 * Tells the frame of an app that another page is on screen — never on the
 * first one — so a layout that stays mounted reads again what may have
 * changed meanwhile: the profile, and with it what the person may do.
 */
export function usePathnameChange(
  pathname: string,
  onChange: () => void,
): void {
  const shown = useRef(pathname)

  useEffect(() => {
    if (shown.current === pathname) {
      return
    }

    shown.current = pathname
    onChange()
  }, [
    onChange,
    pathname,
  ])
}
