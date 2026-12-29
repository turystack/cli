// turystack:if sign_in_social
import type { IamUserSocialIdentityReader } from '@/database.readers.js'
// turystack:else
import type { IamUserReader } from '@/database.readers.js'
// turystack:end
// turystack:if sign_in_password
import type { Password, User } from '@/entities/user/index.js'
// turystack:else
import type { User } from '@/entities/user/index.js'
// turystack:end
// turystack:if sign_in_social
import type { UserSocialIdentityProfile } from '@/entities/user-social-identity/index.js'
// turystack:end

type Registration = Pick<User, 'locale'> & {
  time_zone?: User['time_zone']
}

// turystack:if account_form && sign_in_social
export type CreateUserInput = Registration &
  (
    | {
// turystack:if email_required
        email: User['email']
// turystack:if sign_up_email_code
        // A code, or an invitation's link, already proved the address.
// turystack:else
        // An invitation's link already proved the address.
// turystack:end
        email_verified?: boolean
// turystack:end
// turystack:if email && !email_required
        // The address an invitation's link proved: kept only while nobody holds it.
        email?: NonNullable<User['email']>
// turystack:end
        name: User['name']
// turystack:if sign_in_password
        password: Password
// turystack:end
// turystack:if phone_required
        phone: User['phone']
// turystack:end
// turystack:if invite_to_phone && !phone_required
        // The number an invitation's link proved: kept only while nobody holds it.
        phone?: NonNullable<User['phone']>
// turystack:end
      }
    | {
// turystack:if phone_required
        phone: User['phone']
// turystack:end
// turystack:if invite_to_phone && !phone_required
        // The number an invitation's link proved: kept only while nobody holds it.
        phone?: NonNullable<User['phone']>
// turystack:end
        social_identity: UserSocialIdentityProfile
      }
  )
// turystack:end
// turystack:if account_form && !sign_in_social
export type CreateUserInput = Registration & {
// turystack:if email_required
    email: User['email']
// turystack:if sign_up_email_code
    // A code, or an invitation's link, already proved the address.
// turystack:else
    // An invitation's link already proved the address.
// turystack:end
    email_verified?: boolean
// turystack:end
// turystack:if email && !email_required
    // The address an invitation's link proved: kept only while nobody holds it.
    email?: NonNullable<User['email']>
// turystack:end
    name: User['name']
// turystack:if sign_in_password
    password: Password
// turystack:end
// turystack:if phone_required
    phone: User['phone']
// turystack:end
// turystack:if invite_to_phone && !phone_required
    // The number an invitation's link proved: kept only while nobody holds it.
    phone?: NonNullable<User['phone']>
// turystack:end
}
// turystack:end
// turystack:if !account_form
export type CreateUserInput = Registration & {
// turystack:if phone_required
    phone: User['phone']
// turystack:end
// turystack:if invite_to_phone && !phone_required
    // The number an invitation's link proved: kept only while nobody holds it.
    phone?: NonNullable<User['phone']>
// turystack:end
    social_identity: UserSocialIdentityProfile
}
// turystack:end

export type CreateUserOptions = {
// turystack:if sign_in_social
  reader: IamUserSocialIdentityReader
// turystack:else
  reader: IamUserReader
// turystack:end
}
