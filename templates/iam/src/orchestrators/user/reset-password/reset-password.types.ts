// turystack:file-if sign_in_password
import type { OtpCode } from '@/entities/otp/index.js'
// turystack:if phone_proof
import type { Password } from '@/entities/user/index.js'
// turystack:else
import type { Password, User } from '@/entities/user/index.js'
// turystack:end

export type ResetPasswordOrchestratorInput = {
  code: OtpCode
// turystack:if phone_proof
  // Address or number.
  identifier: string
// turystack:else
  email: User['email']
// turystack:end
  password: Password
}
