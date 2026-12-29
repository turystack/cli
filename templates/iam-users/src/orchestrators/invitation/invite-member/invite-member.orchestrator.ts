import { Inject, Injectable } from '@nestjs/common'

import { Transactional } from '@turystack/nestjs-database'

// turystack:if invite_to_email && invite_to_phone
import type { User } from '@/entities/user/index.js'
// turystack:end
import type { InviteMemberOrchestratorInput, InviteMemberOrchestratorOptions } from '@/orchestrators/invitation/invite-member/invite-member.types.js'
import { CreateInvitationUseCase } from '@/use-cases/invitation/create-invitation/index.js'
import { FindUserRoleUseCase } from '@/use-cases/user-role/find-user-role/index.js'
import { GetAssignableRoleUseCase } from '@/use-cases/role/get-assignable-role/index.js'
import { FindUserUseCase } from '@/use-cases/user/find-user/index.js'
// turystack:if invite_email || invite_whatsapp
import { GetUserUseCase } from '@/use-cases/user/get-user/index.js'
// turystack:end

@Injectable()
export class InviteMemberOrchestrator {
  constructor(
    @Inject(GetAssignableRoleUseCase)
    private readonly getAssignableRoleUseCase: GetAssignableRoleUseCase,
    @Inject(FindUserUseCase)
    private readonly findUserUseCase: FindUserUseCase,
// turystack:if invite_email || invite_whatsapp
    @Inject(GetUserUseCase)
    private readonly getUserUseCase: GetUserUseCase,
// turystack:end
    @Inject(FindUserRoleUseCase)
    private readonly findUserRoleUseCase: FindUserRoleUseCase,
    @Inject(CreateInvitationUseCase)
    private readonly createInvitationUseCase: CreateInvitationUseCase,
  ) {}

  @Transactional()
  async execute(input: InviteMemberOrchestratorInput, options: InviteMemberOrchestratorOptions) {
    const role = await this.getAssignableRoleUseCase.execute({
      role_id: input.role_id,
    }, { reader: options.reader })
// turystack:if invite_to_email && !invite_to_phone
    const invitee = await this.findUserUseCase.execute({
      email: input.email,
    }, { reader: options.reader })
    const member = invitee
      ? await this.findUserRoleUseCase.execute({
          audience: 'platform',
          user_id: invitee.user_id,
        }, { reader: options.reader })
      : undefined
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
    const invitee = await this.findUserUseCase.execute({
      identifier: input.phone,
    }, { reader: options.reader })
    const member = invitee
      ? await this.findUserRoleUseCase.execute({
          audience: 'platform',
          user_id: invitee.user_id,
        }, { reader: options.reader })
      : undefined
// turystack:end
// turystack:if invite_to_email && invite_to_phone
    // An address and a number may be of two accounts: neither may already belong.
    const emailHolder = await this.holderOf(input.email, options.reader)
    const phoneHolder = await this.holderOf(input.phone, options.reader)
    const emailHolderBelongs = await this.belongs(emailHolder, options.reader)
    const phoneHolderBelongs = await this.belongs(phoneHolder, options.reader)
    const invitee = emailHolder ?? phoneHolder
// turystack:end
// turystack:if invite_email || invite_whatsapp
    // Someone with no account yet reads it in the language of who invites.
    const { locale } =
      invitee ??
      (await this.getUserUseCase.execute({
        user_id: input.actor.user_id,
      }, { reader: options.reader }))
// turystack:end

    return this.createInvitationUseCase.execute({
      actor: input.actor,
// turystack:if invite_to_email && invite_to_phone
      already_member: emailHolderBelongs || phoneHolderBelongs,
// turystack:else
      already_member: member !== undefined,
// turystack:end
// turystack:if invite_to_email
      email: input.email,
// turystack:end
// turystack:if invite_email || invite_whatsapp
      locale,
// turystack:end
// turystack:if invite_to_phone
      phone: input.phone,
// turystack:end
      role,
    }, { reader: options.reader })
  }
// turystack:if invite_to_email && invite_to_phone

  private async holderOf(
    contact: string | undefined,
    reader: InviteMemberOrchestratorOptions['reader'],
  ): Promise<User | undefined> {
    return contact === undefined
      ? undefined
      : this.findUserUseCase.execute({
          identifier: contact,
        }, { reader })
  }

  private async belongs(
    holder: User | undefined,
    reader: InviteMemberOrchestratorOptions['reader'],
  ): Promise<boolean> {
    const member = holder
      ? await this.findUserRoleUseCase.execute({
          audience: 'platform',
          user_id: holder.user_id,
        }, { reader })
      : undefined

    return member !== undefined
  }
// turystack:end
}
