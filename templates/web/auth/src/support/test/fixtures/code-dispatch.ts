// turystack:file-if sign_in_password || sign_in_code || contact_code
/** What the API answers when a code goes out: another may be asked in a minute. */
export function makeCodeDispatch() {
  return {
    // turystack:if email_required
    channel: 'email' as const,
    destination: 'a•••@acme.test',
    // turystack:else
    channel: 'whatsapp' as const,
    destination: '•••• 7665',
    // turystack:end
    expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
    resend_available_at: new Date(Date.now() + 60_000).toISOString(),
  }
}
