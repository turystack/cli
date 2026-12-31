import { Inject, Injectable } from '@nestjs/common'

import type {
  AccessProfile,
  AccessProfileResolver,
  AccessRole,
} from '@turystack/nestjs-access'
import { isId } from '@turystack/fields'
import { ClockService, systemReader } from '@turystack/nestjs-context'
import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { unique } from '@turystack/utils'

import type { Membership } from '@/entities/membership/index.js'
import type { Organization } from '@/entities/organization/index.js'
import { Role, type RoleGrants, type RoleKind } from '@/entities/role/index.js'
import type { Session } from '@/entities/session/index.js'

type HeldMembership = Membership & {
  organization: Pick<Organization, 'status'> | null
  role: {
    kind: RoleKind
    name: string
    role_id: string
    role_permissions: RoleGrants
  } | null
}

function sessionIdOf(value?: string): Session['session_id'] | undefined {
  if (value === undefined) {
    return undefined
  }

  const isSessionId = isId(value, 'ses')

  return isSessionId ? value : undefined
}


function describe(membership: HeldMembership): AccessRole {
  return {
    name: membership.role?.name ?? '',
    permission_ids: Role.keysOf(membership.role?.role_permissions ?? []),
    role_id: membership.role_id,
  }
}

@Injectable()
export class FindAccessProfileUseCase implements AccessProfileResolver {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
  ) {}

  async resolveProfile(
    userId: string,
    _workspaceId?: string,
    sessionId?: string,
  ): Promise<AccessProfile | null> {
    // The access library hands plain strings: what is not a user id names nobody.
    const isUserId = isId(userId, 'usr')

    if (!isUserId) {
      return null
    }

    const liveSessionId = sessionIdOf(sessionId)
    // The session is being resolved: there is no reader yet, the system reads it.
    const person = await this.userRepository.findFirst({ reader: systemReader(),
      where: (fields, { eq }) => eq(fields.user_id, userId),
      with: {
        memberships: {
          with: {
            organization: {
              columns: {
                status: true,
              },
            },
            role: {
              columns: {
                kind: true,
                name: true,
                role_id: true,
              },
              with: {
                role_permissions: {
                  with: {
                    permission: {
                      columns: {
                        key: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
        sessions: {
          where: (fields, { eq, never }) =>
            liveSessionId === undefined
              ? never()
              : eq(fields.session_id, liveSessionId),
        },
      },
    })

    if (!person) {
      return null
    }

    // A suspended organization is closed to everyone in it, sessions already open included.
    const activeMemberships = person.memberships.filter((membership) => {
      const membershipActive = membership.isActive()

      return membershipActive && membership.organization?.status !== 'suspended'
    })

    if (sessionId === undefined) {
      return this.scoped(userId, activeMemberships[0]?.organization_id ?? null, activeMemberships)
    }

    const [session] = person.sessions
    const sessionLive = session?.isLive(this.clockService.now()) ?? false

    if (!session || !sessionLive) {
      return null
    }

    return {
      ...this.scoped(userId, session.organization_id, activeMemberships),
      client: session.client,
      session_id: sessionId,
    }
  }

  // Every app the person's active roles open, wherever this session acts.
  private accessKeys(activeMemberships: readonly HeldMembership[]): string[] {
    return activeMemberships.flatMap((membership) =>
      membership.role ? Role.accessKeys(membership.role.kind) : [],
    )
  }

  private ownAccountKeys(activeMemberships: readonly HeldMembership[]): string[] {
    return activeMemberships
      .flatMap((membership) => describe(membership).permission_ids)
      .filter((key) => Role.isOwnAccountKey(key))
  }

  private scoped(
    userId: string,
    organizationId: string | null,
    activeMemberships: readonly HeldMembership[],
  ): AccessProfile {
    const acting = activeMemberships.find(
      (membership) => membership.organization_id === organizationId,
    )

    // An account belongs to its person, not to a role: out of the session's organization it keeps its own keys.
    if (!acting) {
      return {
        organization_id: null,
        permission_ids: unique([
            ...this.accessKeys(activeMemberships),
            ...Role.ownAccountKeys('organization'),
            ...this.ownAccountKeys(activeMemberships),
          ]),
        user_id: userId,
      }
    }

    return {
      organization_id: acting.organization_id,
      organization_role: describe(acting),
      permission_ids: unique(this.accessKeys(activeMemberships)),
      user_id: userId,
    }
  }
}
