import { Inject, Injectable } from '@nestjs/common'

import type {
  AccessProfile,
  AccessProfileResolver,
} from '@turystack/nestjs-access'
import { isId } from '@turystack/fields'
import { ClockService, systemReader } from '@turystack/nestjs-context'
import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { unique } from '@turystack/utils'

import { getClient } from '__SCOPE__/oauth-clients'

import { Role } from '@/entities/role/index.js'
import type { Session } from '@/entities/session/index.js'

function sessionIdOf(value?: string): Session['session_id'] | undefined {
  if (value === undefined) {
    return undefined
  }

  const isSessionId = isId(value, 'ses')

  return isSessionId ? value : undefined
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
        sessions: {
          where: (fields, { eq, never }) =>
            liveSessionId === undefined
              ? never()
              : eq(fields.session_id, liveSessionId),
        },
        user_roles: {
          with: {
            role: {
              columns: {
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
      },
    })

    if (!person) {
      return null
    }

    // The role of the application signed in to: the team's in the backoffice, the customer's elsewhere.
    const permissionsOf = (audience: string) => {
      const held = person.user_roles.find((userRole) => userRole.audience === audience)

      return Role.keysOf(held?.role?.role_permissions ?? [])
    }
    // Every app the person's roles open, wherever this session is.
    const accessKeys = unique(
      person.user_roles.flatMap((userRole) => Role.accessKeys(userRole.audience)),
    )

    if (sessionId === undefined) {
      return {
        organization_id: null,
        permission_ids: [
          ...accessKeys,
          ...permissionsOf('customer'),
        ],
        user_id: userId,
      }
    }

    const [session] = person.sessions
    const sessionLive = session?.isLive(this.clockService.now()) ?? false

    if (!session || !sessionLive) {
      return null
    }

    return {
      client: session.client,
      organization_id: null,
      permission_ids: [
        ...accessKeys,
        ...permissionsOf(getClient(session.client)?.roleAudience ?? 'customer'),
      ],
      session_id: sessionId,
      user_id: userId,
    }
  }
}
