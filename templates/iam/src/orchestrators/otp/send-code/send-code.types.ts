// turystack:file-if code_request
import type { OtpPurpose } from '@/entities/otp/index.js'
// turystack:if !phone_proof || sign_up_code
import type { User } from '@/entities/user/index.js'
// turystack:end

export type SendCodeOrchestratorInput = {
// turystack:if phone_proof
  // Address or number.
  identifier: string
// turystack:else
  email: User['email']
// turystack:end
// turystack:if sign_up_code && !account_code
  // Nobody holds the contact yet: the code is read in the language of the page.
  locale: User['locale']
  purpose: Extract<OtpPurpose, 'sign_up'>
}
// turystack:end
// turystack:if sign_up_code && account_code
} & (
  | {
      purpose: Extract<OtpPurpose, __ACCOUNT_CODE_PURPOSES__>
    }
  | {
      // Nobody holds the contact yet: the code is read in the language of the page.
      locale: User['locale']
      purpose: 'sign_up'
    }
)
// turystack:end
// turystack:if !sign_up_code
  purpose: Extract<OtpPurpose, __ACCOUNT_CODE_PURPOSES__>
}
// turystack:end
