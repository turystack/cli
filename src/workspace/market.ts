/** What a project takes from its main country. */
export type Market = {
  /** ISO 3166-1 alpha-2. */
  country: string
  /** One of the currencies `@turystack/react-ui` formats. */
  currency: 'brl' | 'eur' | 'usd'
  /** IANA zone. */
  timeZone: string
}

export const DEFAULT_COUNTRY = 'BR'

const EURO_COUNTRIES: ReadonlySet<string> = new Set([
  'AD',
  'AT',
  'BE',
  'CY',
  'DE',
  'EE',
  'ES',
  'FI',
  'FR',
  'GR',
  'HR',
  'IE',
  'IT',
  'LT',
  'LU',
  'LV',
  'MC',
  'ME',
  'MT',
  'NL',
  'PT',
  'SI',
  'SK',
  'SM',
  'VA',
  'XK',
])

/** Of a country with several zones, the one most of its people live in. */
const MAIN_TIME_ZONES: Readonly<Record<string, string>> = {
  AR: 'America/Argentina/Buenos_Aires',
  AU: 'Australia/Sydney',
  BR: 'America/Sao_Paulo',
  CA: 'America/Toronto',
  CL: 'America/Santiago',
  CY: 'Asia/Nicosia',
  EC: 'America/Guayaquil',
  ES: 'Europe/Madrid',
  FM: 'Pacific/Pohnpei',
  GL: 'America/Nuuk',
  KI: 'Pacific/Tarawa',
  MH: 'Pacific/Majuro',
  MN: 'Asia/Ulaanbaatar',
  MX: 'America/Mexico_City',
  PF: 'Pacific/Tahiti',
  PG: 'Pacific/Port_Moresby',
  PT: 'Europe/Lisbon',
  RU: 'Europe/Moscow',
  US: 'America/New_York',
  UZ: 'Asia/Tashkent',
}

type RegionLocale = Intl.Locale & {
  getTimeZones(): string[] | undefined
}

/** The runtime's own table answers for a country with one zone; an unknown code stays in UTC. */
function timeZoneOf(country: string): string {
  const locale = new Intl.Locale(`und-${country}`) as RegionLocale

  return MAIN_TIME_ZONES[country] ?? locale.getTimeZones()?.[0] ?? 'UTC'
}

function currencyOf(country: string): Market['currency'] {
  if (country === 'BR') {
    return 'brl'
  }

  return EURO_COUNTRIES.has(country) ? 'eur' : 'usd'
}

/** The country's currency, or the dollar where react-ui formats no other. */
export function marketOf(country: string = DEFAULT_COUNTRY): Market {
  return {
    country,
    currency: currencyOf(country),
    timeZone: timeZoneOf(country),
  }
}
