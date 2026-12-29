import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { unique } from '@turystack/utils'

import type {
  ListUserContactsByIdsInput,
  UserContact, ListUserContactsByIdsOptions,
} from '@/use-cases/user/list-user-contacts-by-ids/list-user-contacts-by-ids.types.js'

// Where, and in which language, each person is told something: one read, each person once, never a deleted account.
@Injectable()
export class ListUserContactsByIdsUseCase {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
  ) {}

  async execute(input: ListUserContactsByIdsInput, options: ListUserContactsByIdsOptions): Promise<UserContact[]> {
    const userIds = unique(input.user_ids)

    if (userIds.length === 0) {
      return []
    }

    return this.userRepository.findMany({ reader: options.reader,
      columns: {
// turystack:if email
        email: true,
// turystack:end
        locale: true,
// turystack:if phone
        phone: true,
// turystack:end
        user_id: true,
      },
      where: (fields, { inArray }) => inArray(fields.user_id, userIds),
    })
  }
}
