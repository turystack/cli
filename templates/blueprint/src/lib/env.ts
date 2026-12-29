/**
 * Lê uma variável obrigatória. Vazia ou ausente derruba quem pediu: o blueprint
 * nunca abre sem senha nem sem segredo de sessão.
 */
export function requireEnv(
  name: 'BLUEPRINT_PASSWORD' | 'BLUEPRINT_SESSION_SECRET',
): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`${name} é obrigatório e está vazio.`)
  }
  const blank = value.trim().length === 0
  if (blank) {
    throw new Error(`${name} é obrigatório e está vazio.`)
  }
  return value
}
