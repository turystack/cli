/**
 * Roda uma vez quando o servidor sobe. Sem BLUEPRINT_PASSWORD ou
 * BLUEPRINT_SESSION_SECRET o processo termina com código 1: o blueprint nunca
 * fica no ar sem proteção. (Se o hook não rodar, o proxy e as rotas lançam no primeiro
 * acesso e respondem 500.)
 *
 * O import dinâmico dentro do `if` é o que tira `process.exit` do bundle Edge,
 * onde ele não existe.
 */
export async function register() {
  if (
    process.env.NEXT_RUNTIME === 'nodejs' &&
    process.env.NEXT_PHASE !== 'phase-production-build'
  ) {
    const { assertBlueprintEnv } = await import('./instrumentation.node')
    assertBlueprintEnv()
  }
}
