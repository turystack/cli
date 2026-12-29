import { Inject, Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'
import type {
  NotificationRecipient,
  NotificationRecipientsPort,
} from '@turystack/nestjs-notifications'

import { userSchema } from '@/entities/user/index.js'
import { ListUserContactsByIdsUseCase } from '@/use-cases/user/list-user-contacts-by-ids/index.js'

/** Who a notification reaches, as the worker asks: people by id, each with their contacts and language. */
@Injectable()
export class IamNotificationRecipients implements NotificationRecipientsPort {
  constructor(
    @Inject(ListUserContactsByIdsUseCase)
    private readonly listUserContactsByIdsUseCase: ListUserContactsByIdsUseCase,
  ) {}

  async findUsers(input: {
    user_ids: readonly string[]
  }): Promise<readonly NotificationRecipient[]> {
// turystack:if email && phone
    return this.listUserContactsByIdsUseCase.execute({
      user_ids: input.user_ids.map((userId) =>
        userSchema.shape.user_id.parse(userId),
      ),
    }, {
      reader: systemReader(),
    })
// turystack:end
// turystack:if !email
    const contacts = await this.listUserContactsByIdsUseCase.execute({
      user_ids: input.user_ids.map((userId) =>
        userSchema.shape.user_id.parse(userId),
      ),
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
      user_ids: input.user_ids.map((userId) =>
        userSchema.shape.user_id.parse(userId),
      ),
    }, {
      reader: systemReader(),
    })

    return contacts.map((contact) => ({
      ...contact,
      phone: null,
    }))
// turystack:end
  }

  // The library's port asks for the three below; no topic here names a team.
  async findOrganizationTeam(): Promise<readonly NotificationRecipient[]> {
    return []
  }

  async findWorkspaceTeam(): Promise<readonly NotificationRecipient[]> {
    return []
  }

  async findTeamOwners(): Promise<readonly NotificationRecipient[]> {
    return []
  }
}
