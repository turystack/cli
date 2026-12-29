import { appliesTo, questionOf, viewOf } from './answers.js'
import {
  emailIsProved,
  emailUse,
  manyLocales,
  phoneIsProved,
  phoneUse,
  signsInCustomers,
  signsUpByForm,
  writesNativeApp,
} from './catalog.js'
import type { Answers } from './types.js'

/**
 * What a template may ask about the project, by name. A template never reads
 * an answer: one answer means several of these, and several answers can mean
 * the same one.
 */
export const FEATURES = [
  'account_code',
  'account_form',
  'app_console',
  'app_backoffice',
  'audit',
  'code_request',
  'contact_claim',
  'contact_claim_by_either',
  'contact_code',
  'company',
  'company_invite_only',
  'content_inputs',
  'content_translation',
  'customer_by_team',
  'customer_notice_email',
  'customer_notice_whatsapp',
  'customer_sign_up',
  'email',
  'email_proof',
  'email_proof_first',
  'email_required',
  'email_verification',
  'identify_email',
  'identify_phone',
  'invitation_code',
  'invitation_email',
  'invitation_email_code',
  'invitation_identifier',
  'invite_email',
  'invite_link',
  'invite_proof',
  'invite_send_choice',
  'invite_to_email',
  'invite_to_phone',
  'invite_whatsapp',
  'invite_workspace_choice',
  'localized_content',
  'many_locales',
  'native_app',
  'notice',
  'notice_email',
  'notice_in_app',
  'notice_preference',
  'notice_push',
  'notice_realtime',
  'notice_whatsapp',
  'open_sign_up',
  'phone',
  'phone_proof',
  'phone_required',
  'recovery_choice',
  'recovery_email',
  'recovery_phone',
  'redis',
  'serverless',
  'sign_in_apple',
  'sign_in_code',
  'sign_in_email_code',
  'sign_in_facebook',
  'sign_in_google',
  'sign_in_microsoft',
  'sign_in_password',
  'sign_in_phone_code',
  'sign_in_redirect',
  'sign_in_social',
  'sign_up_code',
  'sign_up_email_code',
  'sign_up_form',
  'sign_up_phone_code',
  'smtp',
  'translation_anthropic',
  'translation_gemini',
  'translation_openai',
  'whatsapp',
  'workspaces',
] as const

export type Feature = (typeof FEATURES)[number]

export type Features = ReadonlySet<Feature>

export function featuresOf(given: Partial<Answers>): Features {
  const view = viewOf(given)
  const applies = (id: Parameters<typeof questionOf>[0]) =>
    appliesTo(questionOf(id), view)
  const signIn = view.get('sign_in')
  const channels = view.get('channels')
  const apps = view.get('apps')
  const password = signIn.includes('password')
  const recovery = applies('recovery') ? view.get('recovery') : undefined
  const invites = view.get('invite_channels')
  const customerEntry = signsInCustomers(view)
    ? view.get('customer_entry')
    : undefined
  const company = view.get('tenancy') !== 'users'
  const emailCode = signIn.includes('email_code')
  const phoneCode = signIn.includes('phone_code')
  const signInCode = emailCode || phoneCode
  const customerByTeam =
    !company && (customerEntry === 'team' || customerEntry === 'both')
  // Whoever comes may open an account; otherwise the team, or an invitation, lets them in.
  const openSignUp = company
    ? view.get('organization_entry') === 'self'
    : customerEntry !== 'team'
  const signUpForm = signsUpByForm(view) && openSignUp
  const provedEmail = emailIsProved(view)
  const provedPhone = phoneIsProved(view)
  // Without a password, the code of the sign-up is what proves who opens the account.
  const signUpEmailCode =
    signUpForm &&
    emailUse(view) === 'required' &&
    (view.get('email_code') === 'before' || (emailCode && !password))
  const signUpPhoneCode = phoneUse(view) === 'required' && provedPhone
  const emailVerification =
    signUpForm &&
    emailUse(view) === 'required' &&
    provedEmail &&
    !signUpEmailCode
  const contactClaim = customerByTeam && (!emailVerification || signUpPhoneCode)
  const customerNoticeEmail =
    customerByTeam && emailUse(view) === 'required' && provedEmail
  // An account the team opens has only the contacts every account has: the password is first set through one of them.
  const recoversByEmail =
    recovery !== 'phone' || (customerByTeam && phoneUse(view) !== 'required')
  const recoversByPhone =
    recovery === undefined
      ? !provedEmail
      : recovery !== 'email' ||
        (customerByTeam && emailUse(view) !== 'required')
  // A copied link names a contact too: the code of the acceptance goes there.
  const invitesByLinkToEmail =
    invites.includes('link') && !invites.includes('whatsapp') && provedEmail
  const invitesToEmail = invites.includes('email') || invitesByLinkToEmail
  const invitesToPhone =
    invites.includes('whatsapp') ||
    (invites.includes('link') && !invitesToEmail)
  const invitationCode =
    emailCode || (phoneCode && (signUpPhoneCode || invitesToPhone))
  const invitationEmail = invitesToPhone && emailUse(view) === 'required'
  // Typed by who opens an account, at the sign-up or at an invitation, and proved there.
  const signUpCode =
    signUpEmailCode || signUpPhoneCode || (invitationEmail && provedEmail)
  const translates =
    applies('content_translation') && view.get('content_translation') === 'yes'
  const translator = translates ? view.get('translation_provider') : undefined
  const contentInputs =
    applies('content_inputs') && view.get('content_inputs') === 'yes'
  const on: Record<Feature, boolean> = {
    // A code sent to the contact of an account, to sign in or to recover the password.
    account_code: password || signInCode,
    // An account opens by a form, at the sign-up or at an invitation; otherwise a provider opens it.
    account_form: password || invitationCode,
    app_backoffice: apps.includes('backoffice'),
    app_console: apps.includes('console'),
    audit: view.get('audit') === 'yes',
    // Someone not signed in may ask for a code.
    code_request: password || signInCode || signUpCode,
    company,
    company_invite_only: company && view.get('organization_entry') === 'invite',
    // The first sign-in proves the contact the team typed; one typed at a sign-up has its own proof.
    contact_claim: contactClaim,
    // Two people may type one address: until a number is proved, the account the team opened answers by it.
    contact_claim_by_either: contactClaim && emailVerification,
    // A code that proves a contact no account holds yet.
    contact_code: signUpCode || invites.includes('link'),
    content_inputs: contentInputs,
    content_translation: translates,
    customer_by_team: customerByTeam,
    // What tells the customer of the account the team opened: by e-mail while the account has one.
    customer_notice_email: customerNoticeEmail,
    customer_notice_whatsapp: customerByTeam && !customerNoticeEmail,
    customer_sign_up: customerEntry === 'self' || customerEntry === 'both',
    email: emailUse(view) !== 'none',
    email_proof: provedEmail,
    email_proof_first: provedEmail && view.get('email_code') === 'before',
    email_required: emailUse(view) === 'required',
    // Typed at the sign-up and proved in the profile.
    email_verification: emailVerification,
    // The contacts a person may type to say whose account it is.
    identify_email: provedEmail && (password || emailCode),
    identify_phone: provedPhone && (password || phoneCode),
    // To the invited address, or to the contact typed where any may accept.
    invitation_code: invitationCode,
    // An invitation that proves a number: the address the account needs is typed.
    invitation_email: invitationEmail,
    invitation_email_code: invitationEmail && provedEmail,
    // Who already has an account may hold it by another contact than the invited one.
    invitation_identifier: signUpPhoneCode || invitesToPhone,
    invite_email: invites.includes('email'),
    invite_link: invites.includes('link'),
    // A link says by which contact it arrived, when it can arrive by more than one way or by none.
    invite_proof: invites.includes('link') || invites.length > 1,
    invite_send_choice:
      applies('invite_send') && view.get('invite_send') === 'choose',
    invite_to_email: invitesToEmail,
    invite_to_phone: invitesToPhone,
    invite_whatsapp: invites.includes('whatsapp'),
    invite_workspace_choice:
      applies('invite_scope') && view.get('invite_scope') === 'workspaces',
    // What a person writes for others to read is kept in every language, whoever fills them.
    localized_content: translates || contentInputs,
    many_locales: manyLocales(view),
    // Without a company the end user signs in on the screens of a native app.
    native_app: !company || writesNativeApp(view),
    // The project tells people something of its own, through a channel this repository writes.
    notice: channels.some((channel) => channel !== 'push'),
    notice_email: channels.includes('email'),
    notice_in_app: channels.includes('in_app'),
    // A channel a person may turn off: what only refreshes a screen is not one.
    notice_preference: [
      'email',
      'in_app',
      'whatsapp',
    ].some((channel) => channels.includes(channel)),
    notice_push: channels.includes('push'),
    notice_realtime: channels.includes('realtime'),
    notice_whatsapp: channels.includes('whatsapp'),
    open_sign_up: openSignUp,
    phone: phoneUse(view) !== 'none',
    phone_proof: provedPhone,
    phone_required: phoneUse(view) === 'required',
    recovery_choice:
      recovery !== undefined && recoversByEmail && recoversByPhone,
    // Asked only when both contacts are proved; otherwise it is the one that is.
    recovery_email: password && provedEmail && recoversByEmail,
    recovery_phone: password && provedPhone && recoversByPhone,
    redis: view.get('idempotency_store') === 'redis',
    serverless: view.get('hosting') === 'serverless',
    sign_in_apple: signIn.includes('apple'),
    sign_in_code: signInCode,
    sign_in_email_code: emailCode,
    sign_in_facebook: signIn.includes('facebook'),
    sign_in_google: signIn.includes('google'),
    sign_in_microsoft: signIn.includes('microsoft'),
    sign_in_password: password,
    sign_in_phone_code: phoneCode,
    // A provider that answers on a page of the sign-in app; Apple answers in its own window.
    sign_in_redirect: [
      'facebook',
      'google',
      'microsoft',
    ].some((provider) => signIn.includes(provider)),
    sign_in_social: [
      'apple',
      'facebook',
      'google',
      'microsoft',
    ].some((provider) => signIn.includes(provider)),
    sign_up_code: signUpCode,
    sign_up_email_code: signUpEmailCode,
    sign_up_form: signUpForm,
    sign_up_phone_code: signUpPhoneCode,
    smtp: applies('email_provider') && view.get('email_provider') === 'smtp',
    translation_anthropic: translator === 'anthropic',
    translation_gemini: translator === 'gemini',
    translation_openai: translator === 'openai',
    // Some message leaves by Meta: a code, a notice or an invitation.
    whatsapp:
      provedPhone ||
      channels.includes('whatsapp') ||
      invites.includes('whatsapp'),
    workspaces: view.get('tenancy') === 'workspaces',
  }

  return new Set(FEATURES.filter((feature) => on[feature]))
}

/** A project nobody chose anything for: what the tests of the templates start from. */
export const DEFAULT_FEATURES: Features = featuresOf({})

/** Who translates the texts people write: the provider answered, or nobody. */
export function translationProviderOf(
  features: Features,
): 'anthropic' | 'gemini' | 'openai' | undefined {
  return (
    [
      'anthropic',
      'gemini',
      'openai',
    ] as const
  ).find((provider) => features.has(`translation_${provider}`))
}
