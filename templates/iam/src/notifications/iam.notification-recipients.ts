import { Inject, Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'
import type {
  NotificationRecipient,
  NotificationRecipientsPort,
} from '@turystack/nestjs-notifications'

import { organizationSchema } from '@/entities/organization/index.js'
import { type User, userSchema } from '@/entities/user/index.js'
// turystack:if workspaces
import { workspaceSchema } from '@/entities/workspace/index.js'
// turystack:end
import { ListAdministratorUserIdsUseCase } from '@/use-cases/membership/list-administrator-user-ids/index.js'
import { ListTeamUserIdsUseCase } from '@/use-cases/membership/list-team-user-ids/index.js'
import { ListUserContactsByIdsUseCase } from '@/use-cases/user/list-user-contacts-by-ids/index.js'

/**
 * Who a notification reaches, as the worker asks: people by id, the team of an
// turystack:if workspaces
 * organization or of a workspace that holds the topic's permission, and who
 * answers for the organization — each with their contacts and language.
// turystack:else
 * organization that holds the topic's permission, and who answers for the organization — each with their contacts and language.
// turystack:end
 */
@Injectable()
export class IamNotificationRecipients implements NotificationRecipientsPort {
  constructor(
    @Inject(ListUserContactsByIdsUseCase)
    private readonly listUserContactsByIdsUseCase: ListUserContactsByIdsUseCase,
    @Inject(ListTeamUserIdsUseCase)
    private readonly listTeamUserIdsUseCase: ListTeamUserIdsUseCase,
    @Inject(ListAdministratorUserIdsUseCase)
    private readonly listAdministratorUserIdsUseCase: ListAdministratorUserIdsUseCase,
  ) {}

  async findUsers(input: {
    user_ids: readonly string[]
  }): Promise<readonly NotificationRecipient[]> {
    return this.contactsOf(
      input.user_ids.map((userId) => userSchema.shape.user_id.parse(userId)),
    )
  }

  async findOrganizationTeam(input: {
    organization_id: string
    permission: string | null
  }): Promise<readonly NotificationRecipient[]> {
    return this.contactsOf(
      await this.listTeamUserIdsUseCase.execute({
        organization_id: organizationSchema.shape.organization_id.parse(
          input.organization_id,
        ),
        permission: input.permission,
      }, {
      reader: systemReader(),
    }),
    )
  }

// turystack:if workspaces
  async findWorkspaceTeam(input: {
    permission: string | null
    workspace_id: string
  }): Promise<readonly NotificationRecipient[]> {
    return this.contactsOf(
      await this.listTeamUserIdsUseCase.execute({
        permission: input.permission,
        workspace_id: workspaceSchema.shape.workspace_id.parse(
          input.workspace_id,
        ),
      }, {
      reader: systemReader(),
    }),
    )
  }

  // A notice that names only the workspace still reaches who runs it: the administrators linked there.
  async findTeamOwners(input: {
    organization_id: string | null
    workspace_id: string | null
  }): Promise<readonly NotificationRecipient[]> {
    return this.contactsOf(
      await this.listAdministratorUserIdsUseCase.execute(
        input.organization_id === null
          ? {
              workspace_id: workspaceSchema.shape.workspace_id.parse(
                input.workspace_id,
              ),
            }
          : {
              organization_id: organizationSchema.shape.organization_id.parse(
                input.organization_id,
              ),
            }, {
      reader: systemReader(),
    }),
    )
  }
// turystack:else
  // The library's port asks for it; no topic here names one.
  async findWorkspaceTeam(): Promise<readonly NotificationRecipient[]> {
    return []
  }

  async findTeamOwners(input: {
    organization_id: string | null
  }): Promise<readonly NotificationRecipient[]> {
    return this.contactsOf(
      await this.listAdministratorUserIdsUseCase.execute({
        organization_id: organizationSchema.shape.organization_id.parse(
          input.organization_id,
        ),
      }, {
        reader: systemReader(),
      }),
    )
  }
// turystack:end

// turystack:if email && phone
  private contactsOf(
// turystack:else
  private async contactsOf(
// turystack:end
    userIds: readonly User['user_id'][],
  ): Promise<readonly NotificationRecipient[]> {
// turystack:if email && phone
    return this.listUserContactsByIdsUseCase.execute({
      user_ids: userIds,
    }, {
      reader: systemReader(),
    })
// turystack:end
// turystack:if !email
    const contacts = await this.listUserContactsByIdsUseCase.execute({
      user_ids: userIds,
    }, {
      reader: systemReader(),
    })

    return contacts.map((contact) => ({
      ...contact,
      email: null,
    }))
// turystack:end
// turystack:if !phone
    const contacts = await this.listUserContactsByIdsUseCase.execute({
      user_ids: userIds,
    }, {
      reader: systemReader(),
    })

    return contacts.map((contact) => ({
      ...contact,
      phone: null,
    }))
// turystack:end
  }
}
