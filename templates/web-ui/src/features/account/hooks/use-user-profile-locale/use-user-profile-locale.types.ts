import type { ApplicationLocale } from '@/support/application-locales/application-locales.constants.js'

/** What the app hands the switch: its save, and what the profile holds. */
export type UserProfileLocaleSave = {
  /** Saves the locale to the profile; it rejects with the API's refusal. */
  onSave: (locale: ApplicationLocale) => Promise<unknown>
  /** The locale the profile holds, as last read; `undefined` before it arrives. */
  saved: string | undefined
}

export type UserProfileLocaleChange = {
  /**
   * The person's own switch; a cleared choice (`null`) changes nothing. It
   * settles with the refusal that reverted it, or nothing once it is saved.
   */
  change: (next: ApplicationLocale | null) => Promise<unknown>
  /** The last save the API refused (a 4xx), shown next to the switch. */
  refused: unknown
}
