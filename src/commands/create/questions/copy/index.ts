import type { SupportedLocale } from '../../../../workspace/locales.js'
import { DE_COPY } from './de.js'
import { EN_COPY } from './en.js'
import { ES_COPY } from './es.js'
import { FR_COPY } from './fr.js'
import { IT_COPY } from './it.js'
import { PT_BR_COPY } from './pt-br.js'
import type { CreateCopy } from './types.js'

const COPY: Record<SupportedLocale, CreateCopy> = {
  de: DE_COPY,
  en: EN_COPY,
  es: ES_COPY,
  fr: FR_COPY,
  it: IT_COPY,
  'pt-br': PT_BR_COPY,
}

export function copyOf(locale: SupportedLocale): CreateCopy {
  return COPY[locale]
}

export function fill(message: string, name: string, value: string): string {
  return message.replaceAll(`{${name}}`, value)
}
