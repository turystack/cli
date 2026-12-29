// turystack:file-if sign_in_code
import type { OtpCode } from '@/entities/otp/index.js'
// turystack:if !phone_proof
import type { User } from '@/entities/user/index.js'
// turystack:end

export type SignInWithCodeOrchestratorInput = {
  code: OtpCode
// turystack:if phone_proof
  // Address or number.
  identifier: string
// turystack:else
  email: User['email']
// turystack:end
}
