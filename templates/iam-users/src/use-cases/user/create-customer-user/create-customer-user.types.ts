// turystack:file-if customer_by_team
import type { IamUserReader } from '@/database.readers.js'
import type { User } from '@/entities/user/index.js'

// turystack:if email_required && phone_required
export type CreateCustomerUserInput = Pick<User, 'email' | 'locale' | 'name' | 'phone'>
// turystack:end
// turystack:if email_required && !phone_required
export type CreateCustomerUserInput = Pick<User, 'email' | 'locale' | 'name'>
// turystack:end
// turystack:if !email_required
export type CreateCustomerUserInput = Pick<User, 'locale' | 'name' | 'phone'>
// turystack:end

export type CreateCustomerUserOptions = {
  reader: IamUserReader
}
