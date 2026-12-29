// turystack:file-if invite_to_email && invite_to_phone
import type { ContactPair } from '@/features/invitation/support/invitation-contact/invitation-contact.types.js'

/** An invitation has an address, a number or both: the address names it first. */
export function contactOfInvitation({
  email,
  phone,
}: ContactPair): string {
  return email ?? phone ?? ''
}
