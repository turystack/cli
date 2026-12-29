import { Entity, EntityOf } from '@turystack/entity'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { REFRESH_GRACE_SECONDS } from '@/entities/session/session.constants.js'
import { sessionSchema } from '@/entities/session/session.schema.js'
import type { SessionRotation } from '@/entities/session/session.types.js'

type Family = [
  RegExp,
  string,
]

const BROWSERS: Family[] = [
  [
    /Edg\//u,
    'Edge',
  ],
  [
    /OPR\/|Opera/u,
    'Opera',
  ],
  [
    /Firefox\//u,
    'Firefox',
  ],
  [
    /Chrome\/|CriOS\//u,
    'Chrome',
  ],
  [
    /Safari\//u,
    'Safari',
  ],
]

const SYSTEMS: Family[] = [
  [
    /iPhone|iPad|iPod/u,
    'iOS',
  ],
  [
    /Android/u,
    'Android',
  ],
  [
    /Mac OS X|Macintosh/u,
    'macOS',
  ],
  [
    /Windows/u,
    'Windows',
  ],
  [
    /Linux/u,
    'Linux',
  ],
]

function familyOf(userAgent: string, families: Family[]): string | undefined {
  return families.find(([pattern]) => pattern.test(userAgent))?.[1]
}

@Entity('iam.session')
export class Session extends EntityOf(sessionSchema) {
  isLive(now: Date): boolean {
    const deadline = this.expires_at.getTime()
    const instant = now.getTime()

    return this.status === 'active' && deadline > instant
  }

  rotationOf(refreshTokenHash: string, now: Date): SessionRotation {
    const live = this.isLive(now)

    if (!live) {
      return 'refuse'
    }

    if (refreshTokenHash === this.refresh_token_hash) {
      return 'rotate'
    }

    if (refreshTokenHash !== this.previous_refresh_token_hash) {
      return 'refuse'
    }

    const sinceLastUse = now.getTime() - this.last_used_at.getTime()
    const withinGrace = sinceLastUse <= REFRESH_GRACE_SECONDS * 1000

    return withinGrace ? 'replay' : 'reuse'
  }

  checkIfOwnedBy(userId: string): void {
    if (this.user_id !== userId) {
      throw new iamExceptions.sessionNotFound()
    }
  }

  checkIfLive(now: Date): void {
    const live = this.isLive(now)

    if (!live) {
      throw new iamExceptions.sessionNotFound()
    }
  }

  describe(currentSessionId: string | undefined) {
    return {
      client: this.client,
      created_at: this.created_at,
      current: this.session_id === currentSessionId,
      device: this.device,
      expires_at: this.expires_at,
      last_used_at: this.last_used_at,
      location: this.location,
      method: this.method,
      session_id: this.session_id,
    }
  }

  static deviceOf(userAgent: string | null): string | null {
    if (userAgent === null) {
      return null
    }

    const browser = familyOf(userAgent, BROWSERS)
    const system = familyOf(userAgent, SYSTEMS)

    if (browser && system) {
      return `${browser} on ${system}`
    }

    return browser ?? system ?? null
  }
}
