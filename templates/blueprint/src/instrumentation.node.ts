import { requireEnv } from '@/lib/env'

/** Encerra o processo se faltar uma das duas variáveis do acesso. */
export function assertBlueprintEnv(): void {
  try {
    requireEnv('BLUEPRINT_PASSWORD')
    requireEnv('BLUEPRINT_SESSION_SECRET')
  } catch (error) {
    console.error(
      `[blueprint] ${(error as Error).message} O servidor não vai subir.`,
    )
    process.exit(1)
  }
}
