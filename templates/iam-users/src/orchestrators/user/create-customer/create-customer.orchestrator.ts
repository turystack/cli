// turystack:file-if customer_by_team
import { Inject, Injectable } from '@nestjs/common'

import { Transactional } from '@turystack/nestjs-database'

import { CUSTOMER_ROLE_KEY } from '@/entities/role/index.js'
import type { User } from '@/entities/user/index.js'
import type { CreateCustomerOrchestratorInput, CreateCustomerOrchestratorOptions } from '@/orchestrators/user/create-customer/create-customer.types.js'
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
import { CreateUserRoleUseCase } from '@/use-cases/user-role/create-user-role/index.js'
import { CreateCustomerUserUseCase } from '@/use-cases/user/create-customer-user/index.js'
import { GetUserUseCase } from '@/use-cases/user/get-user/index.js'

@Injectable()
export class CreateCustomerOrchestrator {
  constructor(
    @Inject(GetUserUseCase)
    private readonly getUserUseCase: GetUserUseCase,
    @Inject(CreateCustomerUserUseCase)
    private readonly createCustomerUserUseCase: CreateCustomerUserUseCase,
    @Inject(GetShippedRoleUseCase)
    private readonly getShippedRoleUseCase: GetShippedRoleUseCase,
    @Inject(CreateUserRoleUseCase)
    private readonly createUserRoleUseCase: CreateUserRoleUseCase,
  ) {}

  @Transactional()
  async execute(input: CreateCustomerOrchestratorInput, options: CreateCustomerOrchestratorOptions): Promise<User> {
    // The person has chosen no language yet: they read in the one of who opens the account.
    const { locale } = await this.getUserUseCase.execute({
      user_id: input.actor.user_id,
    }, { reader: options.reader })
    const role = await this.getShippedRoleUseCase.execute({
      key: CUSTOMER_ROLE_KEY,
    }, { reader: options.reader })
    const userCreated = await this.createCustomerUserUseCase.execute({
// turystack:if email_required
      email: input.email,
// turystack:end
      locale,
      name: input.name,
// turystack:if phone_required
      phone: input.phone,
// turystack:end
    }, { reader: options.reader })

    await this.createUserRoleUseCase.execute({
      role,
      user_id: userCreated.user_id,
    }, { reader: options.reader })

    return userCreated
  }
}
