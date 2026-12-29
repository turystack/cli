import {
  parseSiteConfig,
  SITE_CONFIG_FILE,
  type SiteConfig,
} from '@turystack/infra/site-config'

import { SITE_CONFIG_TIMEOUT_MILLISECONDS } from '@/client/site-config/site-config.constants.js'

export type { SiteConfig }

/** The stage's values, once `loadSiteConfig` has read them. */
let loaded: SiteConfig | undefined

/**
 * Reads `/config.json` — what the infra writes into the site of each stage,
 * and the Vite server answers in development — before the first render. The
 * build is the same bytes in every stage, so the API's address and the other
 * sites' are never compiled in. A missing or malformed file fails the boot
 * here, with what was wrong, instead of at the first request.
 */
export async function loadSiteConfig(): Promise<SiteConfig> {
  const response = await fetch(`/${SITE_CONFIG_FILE}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(SITE_CONFIG_TIMEOUT_MILLISECONDS),
  })

  if (!response.ok) {
    throw new Error(`/${SITE_CONFIG_FILE} answered ${response.status}`)
  }

  loaded = parseSiteConfig(await response.json())

  return loaded
}

/** The stage's values; `main.tsx` loads them before anything reads them. */
export function siteConfig(): SiteConfig {
  if (!loaded) {
    throw new Error(
      `siteConfig() before loadSiteConfig(): main.tsx reads /${SITE_CONFIG_FILE} first`,
    )
  }

  return loaded
}
