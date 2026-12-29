import type { IamOtpReader } from '@/database.readers.js'
import type { Otp, OtpCode } from '@/entities/otp/index.js'
// turystack:if contact_code
import type { User } from '@/entities/user/index.js'
// turystack:end

// turystack:if contact_code
export type ConsumeOtpInput = Pick<Otp, 'target'> & {
  purpose: Exclude<Otp['purpose'], 'sign_up'>
// turystack:else
export type ConsumeOtpInput = Pick<Otp, 'purpose' | 'target'> & {
// turystack:end
  code: OtpCode
  // When the person is known, the code must be theirs.
  user_id?: Otp['user_id']
}

// turystack:if contact_code
// Proves a contact before its account exists.
export type ConsumeSignUpOtpInput = Pick<Otp, 'target'> & {
  code: OtpCode
  purpose: 'sign_up'
  user_id?: never
}

export type ConsumedOtp<
  Input extends ConsumeOtpInput | ConsumeSignUpOtpInput,
> = {
  user_id: Input extends ConsumeSignUpOtpInput ? null : User['user_id']
}

// turystack:end
export type ConsumeOtpOptions = {
  reader: IamOtpReader
}
