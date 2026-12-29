// turystack:file-if sign_in_password
// turystack:if email_verification
import { Card, Flex, Separator } from '@turystack/react-ui'
// turystack:else
import { Card, Flex } from '@turystack/react-ui'
// turystack:end

// turystack:if email_verification
import { UserContactVerification } from '@/features/account/components/user-contact-verification/user-contact-verification.js'
// turystack:end
import { UserPasswordSetting } from '@/features/account/components/user-password-setting/user-password-setting.js'
import type { UserSecurityCardProps } from '@/features/account/components/user-security-card/user-security-card.types.js'

// turystack:if email_verification
/**
 * How the person signs in and the address they are reached at, as two rows
 * of one list in the same shape — the section's header already names it, so
 * the card says nothing above them. The app renders it where its audience's
 * contract carries the person's own security, and hands it the calls that
 * change them.
 */
// turystack:end
export function UserSecurityCard({
  audience,
  onChangePassword,
  // turystack:if email_verification
  onSendVerificationCode,
  onVerifyContact,
  // turystack:end
  profile,
}: UserSecurityCardProps) {
  return (
    <Card>
      <Card.Content>
        <Flex
          align="stretch"
          direction="column"
          gap="md"
        >
          <UserPasswordSetting
            audience={audience}
            hasPassword={profile.user.has_password}
            onChangePassword={onChangePassword}
          />
          {/* turystack:if email_verification */}
          <Separator />
          <UserContactVerification
            audience={audience}
            onSendVerificationCode={onSendVerificationCode}
            onVerifyContact={onVerifyContact}
            profile={profile}
          />
          {/* turystack:end */}
        </Flex>
      </Card.Content>
    </Card>
  )
}
