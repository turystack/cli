import brand from '__SCOPE__/brand/brand.json'

/** O nome do produto, de `packages/brand`: ao lado do símbolo e no título das páginas. */
export const PROJECT_NAME = brand.name

/** Slug do projeto: compõe o nome do cookie de sessão. */
export const PROJECT_SLUG = '__PROJECT__'

/**
 * Onde o mock do contrato atende no navegador: ele assume o nome portless da
 * API, então o Design fala com a mesma origem que os frontends.
 */
export const DESIGN_API_URL = '__API_URL__'
