import type { ReactNode } from 'react'

import type { ModalProps } from '@turystack/react-ui'

/** Where the dialog stands: the address, the code sent to it, the address proved. */
export type ApplicationCodeVerificationStep = 'request' | 'code' | 'verified'

/** What the API answers when a code goes out, as far as the dialog reads it. */
export type ApplicationCodeDispatch = {
  resend_available_at: string
}

/**
 * One dialog for every "prove this address is yours with a code": the
 * subject's words and its two calls come in, the steps, the countdown, the
 * refusals and the leave guard are the piece's own.
 */
export type ApplicationCodeVerificationProps = {
  description: string // one line under the title: why proving the address is worth it
  highlights: readonly string[] // what proving it gives, listed under the subject on the first step
  mark: ReactNode // the subject's mark in the header tile, a react-icons icon at 20
  notSent: string // the toast title when sending fails unexpectedly
  notVerified: string // the toast title when checking the code fails unexpectedly
  onDismiss: () => void // closes the dialog: Done, Cancel, or a leave the person confirmed
  onRequestTarget: () => Promise<string | undefined> // the first step's submit: the address to send to, undefined while its own field refuses what was typed
  onSendCode: (target: string) => Promise<ApplicationCodeDispatch> // the app's call that sends a code, first and again; its answer says when the next one may go
  onSubmitCode: (code: string, target: string) => Promise<unknown> // the app's call that checks the code
  open: NonNullable<ModalProps['open']> // whether the dialog is open
  request: ReactNode // the first step's subject: the address card, or the field that takes a new address
  requestDirty?: boolean // whether the first step holds something typed, for the leave guard
  submit: string // the code step's verb ("Verify", "Change email")
  title: string // the dialog's title
  verifiedDescription: string // one line under the proved address: what it does from now on
  verifiedTitle: string // the success state's title
}

export type ApplicationCodeVerificationHeaderProps = Pick<
  ApplicationCodeVerificationProps,
  'description' | 'mark' | 'title'
> & {
  step: ApplicationCodeVerificationStep
}

export type ApplicationCodeRequestStepProps = Pick<
  ApplicationCodeVerificationProps,
  'highlights' | 'request'
> & {
  onCancel: () => void
  onSend: () => Promise<void>
}

export type ApplicationCodeEntryStepProps = Pick<
  ApplicationCodeVerificationProps,
  'submit'
> & {
  onCodeChange: (code: string) => void
  onResend: () => Promise<ApplicationCodeDispatch | null> // null when the code did not go out
  resendAvailableAt: string
  onSubmitCode: (code: string) => Promise<boolean> // settles true once the code is accepted; false clears the cells
  target: string
}

export type ApplicationCodeVerifiedStepProps = Pick<
  ApplicationCodeVerificationProps,
  'verifiedDescription' | 'verifiedTitle'
> & {
  onDone: () => void
  target: string
}
