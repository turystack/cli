import { Body, Inject } from '@nestjs/common'

import {
  ACL,
  AuthenticatedProfile,
} from '@turystack/nestjs-access'
import { Controller, Route } from '@turystack/nestjs-server'
import { ContextService, readerFromContext } from '@turystack/nestjs-context'

import {
// turystack:if email_proof
  ConfirmEmailChangeOrchestrator,
// turystack:end
// turystack:if phone_proof
  ConfirmPhoneChangeOrchestrator,
// turystack:end
  GetUserProfileUseCase,
  PERMISSION,
// turystack:if email_proof
  RequestEmailChangeOrchestrator,
// turystack:end
// turystack:if phone_proof
  RequestPhoneChangeOrchestrator,
// turystack:end
  type RequestProfile,
// turystack:if email_verification
  RequestVerificationCodeOrchestrator,
// turystack:end
// turystack:if email_verification
  VerifyContactOrchestrator,
// turystack:end
} from '__SCOPE__/iam'
import { type ProfileResponse, profileResponse } from '@/controllers/backoffice/iam/profile/profile.controller.contract.js'
// turystack:if email_proof
import { type EmailChangeBody, type EmailChangeConfirmationBody, emailChangeBody, emailChangeConfirmationBody } from './verification.controller.contract.js'
// turystack:end
// turystack:if phone_proof
import { type PhoneChangeBody, type PhoneChangeConfirmationBody, phoneChangeBody, phoneChangeConfirmationBody } from './verification.controller.contract.js'
// turystack:end
// turystack:if email_verification
import { type VerificationBody, type VerificationCodeBody, verificationBody, verificationCodeBody } from './verification.controller.contract.js'
// turystack:end
import { type RequestCodeResponse, requestCodeResponse } from './verification.controller.contract.js'

@Controller({
  prefix: 'backoffice',
  tag: 'Profile',
})
export class VerificationBackofficeController {
  constructor(
    @Inject(ContextService)
    private readonly contextService: ContextService,
// turystack:if email_verification
    @Inject(RequestVerificationCodeOrchestrator)
    private readonly requestVerificationCodeOrchestrator: RequestVerificationCodeOrchestrator,
// turystack:end
// turystack:if email_verification
    @Inject(VerifyContactOrchestrator)
    private readonly verifyContactOrchestrator: VerifyContactOrchestrator,
// turystack:end
    @Inject(GetUserProfileUseCase)
    private readonly getUserProfileUseCase: GetUserProfileUseCase,
// turystack:if email_proof
    @Inject(RequestEmailChangeOrchestrator)
    private readonly requestEmailChangeOrchestrator: RequestEmailChangeOrchestrator,
// turystack:end
// turystack:if phone_proof
    @Inject(RequestPhoneChangeOrchestrator)
    private readonly requestPhoneChangeOrchestrator: RequestPhoneChangeOrchestrator,
// turystack:end
// turystack:if email_proof
    @Inject(ConfirmEmailChangeOrchestrator)
    private readonly confirmEmailChangeOrchestrator: ConfirmEmailChangeOrchestrator,
// turystack:end
// turystack:if phone_proof
    @Inject(ConfirmPhoneChangeOrchestrator)
    private readonly confirmPhoneChangeOrchestrator: ConfirmPhoneChangeOrchestrator,
// turystack:end
  ) {}

// turystack:if email_verification
  @ACL(PERMISSION.backoffice.profile.verify_email)
  @Route({
    description:
      'Sends a code to the e-mail or the phone of the profile, to verify it.',
    method: 'POST',
    parameters: {
      body: verificationCodeBody,
    },
    path: 'profile::send-verification-code',
    responses: {
      200: requestCodeResponse,
    },
    summary: 'Send Verification Code',
  })
  async requestCode(
    @AuthenticatedProfile() profile: RequestProfile,
    @Body() body: VerificationCodeBody,
  ): Promise<RequestCodeResponse> {
    return this.requestVerificationCodeOrchestrator.execute({
      channel: body.channel,
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })
  }

  @ACL(PERMISSION.backoffice.profile.confirm_email)
  @Route({
    description:
      'Verifies the e-mail or the phone with the code sent to it; the other stays as it was.',
    method: 'POST',
    parameters: {
      body: verificationBody,
    },
    path: 'profile::verify-contact',
    responses: {
      200: profileResponse,
    },
    summary: 'Verify Contact',
  })
  async verify(
    @AuthenticatedProfile() profile: RequestProfile,
    @Body() body: VerificationBody,
  ): Promise<ProfileResponse> {
    await this.verifyContactOrchestrator.execute({
      channel: body.channel,
      code: body.code,
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })

    return this.getUserProfileUseCase.execute({
      organization_id: profile.organization_id,
// turystack:if workspaces
      session_id: profile.session_id,
// turystack:end
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })
  }

// turystack:end
// turystack:if email_proof
  @ACL(PERMISSION.backoffice.profile.change_email)
  @Route({
    description:
      'Sends a code to the new e-mail, to prove it before the account moves to it.',
    method: 'POST',
    parameters: {
      body: emailChangeBody,
    },
    path: 'profile::request-email-change',
    responses: {
      200: requestCodeResponse,
    },
    summary: 'Request Email Change',
  })
  async requestChange(
    @AuthenticatedProfile() profile: RequestProfile,
    @Body() body: EmailChangeBody,
  ): Promise<RequestCodeResponse> {
    return this.requestEmailChangeOrchestrator.execute({
      email: body.email,
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })
  }

  @ACL(PERMISSION.backoffice.profile.confirm_email_change)
  @Route({
    description: 'Moves the account to the new e-mail with the code sent to it.',
    method: 'POST',
    parameters: {
      body: emailChangeConfirmationBody,
    },
    path: 'profile::confirm-email-change',
    responses: {
      200: profileResponse,
    },
    summary: 'Confirm Email Change',
  })
  async confirmChange(
    @AuthenticatedProfile() profile: RequestProfile,
    @Body() body: EmailChangeConfirmationBody,
  ): Promise<ProfileResponse> {
    await this.confirmEmailChangeOrchestrator.execute({
      code: body.code,
      email: body.email,
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })

    return this.getUserProfileUseCase.execute({
      organization_id: profile.organization_id,
// turystack:if workspaces
      session_id: profile.session_id,
// turystack:end
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })
  }

// turystack:end
// turystack:if phone_proof
  @ACL(PERMISSION.backoffice.profile.change_phone)
  @Route({
    description:
      'Sends a code to the new phone, to prove it before the account moves to it.',
    method: 'POST',
    parameters: {
      body: phoneChangeBody,
    },
    path: 'profile::request-phone-change',
    responses: {
      200: requestCodeResponse,
    },
    summary: 'Request Phone Change',
  })
  async requestPhoneChange(
    @AuthenticatedProfile() profile: RequestProfile,
    @Body() body: PhoneChangeBody,
  ): Promise<RequestCodeResponse> {
    return this.requestPhoneChangeOrchestrator.execute({
      phone: body.phone,
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })
  }

  @ACL(PERMISSION.backoffice.profile.confirm_phone_change)
  @Route({
    description: 'Moves the account to the new phone with the code sent to it.',
    method: 'POST',
    parameters: {
      body: phoneChangeConfirmationBody,
    },
    path: 'profile::confirm-phone-change',
    responses: {
      200: profileResponse,
    },
    summary: 'Confirm Phone Change',
  })
  async confirmPhoneChange(
    @AuthenticatedProfile() profile: RequestProfile,
    @Body() body: PhoneChangeConfirmationBody,
  ): Promise<ProfileResponse> {
    await this.confirmPhoneChangeOrchestrator.execute({
      code: body.code,
      phone: body.phone,
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })

    return this.getUserProfileUseCase.execute({
      organization_id: profile.organization_id,
// turystack:if workspaces
      session_id: profile.session_id,
// turystack:end
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })
  }
// turystack:end
}
