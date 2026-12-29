import type { AuditChange } from '@turystack/nestjs-audit'
import { type EnvelopeActor, SYSTEM_ACTOR } from '@turystack/nestjs-events'

export function changeOf<Field extends string>(
  field: Field,
  before: unknown,
  after: unknown,
): Record<Field, AuditChange> {
  return {
    [field]: {
      after,
      before,
    },
  } as Record<Field, AuditChange>
}

export function isPersonActor(actor: EnvelopeActor): boolean {
  return actor.actor_kind === 'user' || actor.actor_kind === 'operator'
}

// Before any session carried the person, the fact names them; a session's person is kept.
export function personOf(
  userId: string | null,
  actor: EnvelopeActor,
): EnvelopeActor {
  const isPerson = isPersonActor(actor)
  const keepsActor = isPerson || userId === null

  if (keepsActor) {
    return actor
  }

  return {
    ...SYSTEM_ACTOR,
    actor_kind: 'user',
    actor_user_id: userId,
  }
}
