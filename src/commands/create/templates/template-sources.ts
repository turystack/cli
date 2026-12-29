import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

import type { GeneratedFiles } from '../../../workspace/fs.js'
import type { Features } from '../questions/features.js'
import { resolveTree } from './conditions.js'
import { signInContactOf, verifiedContactOf } from './contact-copy.js'
import { sessionMethodsOf } from './social-providers.js'

/** The first of the ways this project has, in the order its code would name them. */
function signInTokensOf(features: Features): Record<string, string> {
  const social = (
    [
      'google',
      'apple',
      'microsoft',
      'facebook',
    ] as const
  ).find((provider) => features.has(`sign_in_${provider}`))
  const opening = signInContactOf(features)
  const codeContact = features.has(
    opening === 'phone' ? 'sign_in_phone_code' : 'sign_in_email_code',
  )
    ? opening
    : features.has('sign_in_phone_code')
      ? 'phone'
      : 'email'
  const redirects = [
    'google',
    'microsoft',
    'facebook',
  ] as const
  const proof = features.has('email_proof') ? 'email_change' : 'phone_change'
  const recovery = features.has('sign_in_password') ? 'password_reset' : proof

  const purposes = [
    ...(features.has('sign_in_password')
      ? [
          "'password_reset'",
        ]
      : []),
    ...(features.has('sign_in_code')
      ? [
          "'sign_in'",
        ]
      : []),
  ]

  const [sessionMethod, otherSessionMethod] = sessionMethodsOf(features)

  return {
    // What a code sent to the contact of an account is for.
    __ACCOUNT_CODE_PURPOSES__: purposes.join(' | '),
    // The contact a code that signs in goes to, where it goes to one alone.
    __CODE_CONTACT__: features.has('sign_in_email_code') ? 'email' : 'phone',
    // What someone not signed in asks a code for.
    __CODE_PURPOSE__: features.has('sign_in_code')
      ? 'sign_in'
      : features.has('sign_in_password')
        ? 'password_reset'
        : 'sign_up',
    // The contact the screen of that code opens on, and one of them.
    __CODE_SIGN_IN_CONTACT__: codeContact,
    __CODE_SIGN_IN_VALUE__:
      codeContact === 'phone' ? '+5511998877665' : 'person@acme.test',
    // Another way in than the one a session opens by.
    __OTHER_SESSION_METHOD__: otherSessionMethod,
    // A code any project sends, and what a wrong one is refused with.
    __OTP_PURPOSE__: features.has('sign_in_code') ? 'sign_in' : recovery,
    __OTP_REFUSAL__: features.has('account_code')
      ? 'invalidCode'
      : 'verificationFailed',
    // What a code that proves a contact the account does not hold yet is for.
    __PROOF_PURPOSE__: proof,
    // How that provider names its credential in the address it answers on.
    __PROVIDER_CREDENTIAL__:
      features.has('sign_in_google') || features.has('sign_in_microsoft')
        ? 'id_token'
        : 'access_token',
    // The first one that answers on a page of the sign-in app.
    __REDIRECT_PROVIDER__:
      redirects.find((provider) => features.has(`sign_in_${provider}`)) ?? '',
    __SESSION_METHOD__: sessionMethod,
    __SOCIAL_PROVIDER__: social ?? '',
  }
}

function invitationContactOf(invitation: string, features: Features): string {
  if (!features.has('invite_to_phone')) {
    return `${invitation}.email`
  }

  return features.has('invite_to_email')
    ? `contactOfInvitation(${invitation})`
    : `${invitation}.phone`
}

/**
 * How the screens of this project name what a person signs in with, and the
 * contact every account has: the one a list shows and an account menu reads.
 */
export function contactTokensOf(features: Features): Record<string, string> {
  const identified = features.has('phone_proof')
  const signInContact = signInContactOf(features)
  const invitedContact = features.has('invite_to_email') ? 'email' : 'phone'
  const opensOnInvited =
    features.has('identify_email') &&
    features.has('identify_phone') &&
    (features.has('invite_proof') || features.has('invite_to_phone'))
  // The acceptance opens on the invited contact, where an account may sign in by either.
  const accountContact = opensOnInvited ? invitedContact : signInContact

  return {
    ...signInTokensOf(features),
    __ACCOUNT_CONTACT__: accountContact,
    __ACCOUNT_VALUE__:
      accountContact === 'email' ? 'ana@acme.test' : '+5511998877665',
    __IDENTIFIER__: identified ? 'identifier' : 'email',
    __Identifier__: identified ? 'Identifier' : 'Email',
    // How a screen names an invitation: by the one contact it may have, or by the one it has.
    __INVITATION_CONTACT__: invitationContactOf('invitation', features),
    __INVITED_ADDRESS__: features.has('invite_proof')
      ? "properties.preview.email ?? ''"
      : 'properties.preview.email',
    // The contact an invitation names, and what one looks like.
    __INVITED_CONTACT__: invitedContact,
    // The screen offers the contact the link proved to who already has an account.
    __INVITED_IDENTIFIER__:
      features.has('invite_to_email') && features.has('invite_to_phone')
        ? "properties.preview.email ?? properties.preview.phone ?? ''"
        : features.has('invite_proof')
          ? `properties.preview.${invitedContact} ?? ''`
          : features.has('invite_to_email')
            ? "''"
            : 'properties.preview.phone',
    // The index that keeps one pending invitation for each contact.
    __INVITED_KEY__: features.has('invite_to_email')
      ? 'invitation_pending_key'
      : 'invitation_pending_phone_key',
    __INVITED_VALUE__: features.has('invite_to_email')
      ? 'bia@acme.test'
      : '+5511998877660',
    // The other contact an account opened by an invitation is asked for.
    __OTHER_CONTACT__:
      features.has('phone_required') && features.has('invite_to_email')
        ? 'phone'
        : 'email',
    __PRIMARY_CONTACT__: features.has('email_required') ? 'email' : 'phone',
    // What the link delivered to the contact of the mocked invitation carries.
    __PROVED_TOKEN__: features.has('invite_proof')
      ? `the-token.the-${invitedContact}-proof`
      : 'the-token',
    __ROW_CONTACT__: invitationContactOf('row', features),
    __SIGN_IN_CONTACT__: signInContact,
    __SIGN_IN_VALUE__:
      signInContact === 'email' ? 'ana@acme.test' : '+5511998877665',
    __SIGN_UP_CONTACT__: features.has('sign_up_phone_code')
      ? '+5511998877665'
      : 'ana@acme.test',
    // The invited contact as someone types it: an address in any case.
    __TYPED_VALUE__: features.has('invite_to_email')
      ? 'Bia@Acme.test'
      : '+5511998877660',
    __UNPROVED_CONTACT__: features.has('phone_proof') ? 'email' : 'phone',
    __VERIFIED_CONTACT__: verifiedContactOf(features),
  }
}

function listTemplateFiles(directory: string): string[] {
  return readdirSync(directory, {
    withFileTypes: true,
  }).flatMap((entry) => {
    const path = join(directory, entry.name)

    return entry.isDirectory()
      ? listTemplateFiles(path)
      : [
          path,
        ]
  })
}

/**
 * The files of a template directory, by their path in it, each placeholder
 * (`__SCOPE__`, `__PROJECT__`…) replaced by the project's value and only the
 * parts its features ask for.
 */
export function templateSources(
  directory: string,
  values: Readonly<Record<string, string>>,
  features: Features,
): GeneratedFiles {
  const sources = Object.fromEntries(
    listTemplateFiles(directory)
      .sort()
      .map((path) => [
        relative(directory, path),
        readFileSync(path, 'utf8'),
      ]),
  )

  return Object.fromEntries(
    Object.entries(resolveTree(sources, features)).map(([path, source]) => [
      path,
      Object.entries(values).reduce(
        (written, [name, value]) => written.replaceAll(name, () => value),
        source,
      ),
    ]),
  )
}
