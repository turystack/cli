const REFERENCE_PAGE =
  /^\/?(api-reference\/[^/]+\/[^/]+|events\/[^/]+)\/(?!index$)[^/]+$/

/**
 * A página de uma operação ou de um evento. São a maioria das páginas e só
 * trazem título e contrato: ficam fora do build, que tem limite de tamanho na
 * Amplify, e nascem no primeiro acesso.
 */
export function isReferencePage(route: string): boolean {
  return REFERENCE_PAGE.test(route)
}
