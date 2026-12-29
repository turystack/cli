// turystack:file-if email_verification
import { MailIcon } from '@turystack/react-icons'
import { Badge, Button, Card, Flex, Typography } from '@turystack/react-ui'
import { useState } from 'react'
import { useTranslations } from 'use-intl'

import type {
  UserContact,
  UserContactAddressCardProps,
  UserContactRowProps,
  UserContactVerificationProps,
} from '@/features/account/components/user-contact-verification/user-contact-verification.types.js'
import type { UserProfile } from '@/register.js'
import { usePermissionReason } from '@/hooks/use-permission-reason/use-permission-reason.js'
import { ApplicationCodeVerification } from '@/ui/application-code-verification/application-code-verification.js'
import { ApplicationSettingRow } from '@/ui/application-setting-row/application-setting-row.js'

// turystack:if phone
/** The contacts a profile verifies here: the e-mail. A phone is proved as it is entered. */
// turystack:else
/** The contacts a profile verifies: the e-mail, until an SMS channel exists. */
// turystack:end
export function userContactsOf(profile: UserProfile): UserContact[] {
  return [
    {
      channel: 'email',
      target: profile.user.email,
      verified: profile.user.email_verified,
    },
  ]
}

function UserContactRow({
  audience,
  contact,
  onVerify,
}: UserContactRowProps) {
  const t = useTranslations('iam.security.contact')
  const verify = usePermissionReason([
    `${audience}:profile.verify_email`,
    `${audience}:profile.confirm_email`,
  ])

  function handleVerify() {
    onVerify(contact)
  }

  return (
    <ApplicationSettingRow
      action={
        contact.verified ? undefined : (
          <Button
            ariaLabel={t('verifyEmail')}
            disabledReason={verify.reason}
            loading={verify.loading}
            onClick={handleVerify}
            size="sm"
            variant="outline"
          >
            {t('verify')}
          </Button>
        )
      }
      description={contact.target}
      icon={<MailIcon size={16} />}
      label={t('email')}
      status={
        <Badge
          size="sm"
          variant={contact.verified ? 'success' : 'warning'}
        >
          {contact.verified ? t('verified') : t('unverified')}
        </Badge>
      }
    />
  )
}

/** The address the code goes to, in a card, with the state it is in. */
function UserContactAddressCard({ contact }: UserContactAddressCardProps) {
  const t = useTranslations('iam.security.contact')

  return (
    <Card size="sm">
      <Card.Content>
        <Flex
          align="center"
          gap="sm"
          justify="between"
        >
          <Flex
            align="center"
            gap="sm"
          >
            <Typography
              component="span"
              variant="muted"
            >
              <MailIcon size={16} />
            </Typography>
            <Typography
              truncate
              weight="semibold"
            >
              {contact.target}
            </Typography>
          </Flex>
          <Badge
            dot
            size="sm"
            variant="warning"
          >
            {t('unverified')}
          </Badge>
        </Flex>
      </Card.Content>
    </Card>
  )
}

/**
 * The e-mail of the profile, with whether it is verified and the way to
 * verify it in the shared code dialog. Sending the code and checking it are
 * the app's calls: a check answers the profile, which the app hands back
 * down, so every screen reads the new state at once.
 */
export function UserContactVerification({
  audience,
  onSendVerificationCode,
  onVerifyContact,
  profile,
}: UserContactVerificationProps) {
  const t = useTranslations('iam.security.contact')
  const [verifying, setVerifying] = useState<UserContact | null>(null)

  function close() {
    setVerifying(null)
  }

  function requestTarget() {
    return Promise.resolve(verifying?.target ?? undefined)
  }

  function sendCode() {
    return onSendVerificationCode({
      channel: verifying?.channel ?? 'email',
    })
  }

  async function submitCode(code: string) {
    if (verifying !== null) {
      await onVerifyContact({
        channel: verifying.channel,
        code,
      })
    }
  }

  return (
    <Flex
      align="stretch"
      direction="column"
      gap="md"
    >
      {userContactsOf(profile).map((contact) => (
        <UserContactRow
          audience={audience}
          contact={contact}
          key={contact.channel}
          onVerify={setVerifying}
        />
      ))}
      <ApplicationCodeVerification
        description={t('emailDescription')}
        highlights={[
          t('highlights.recover'),
          t('highlights.notices'),
        ]}
        mark={<MailIcon size={20} />}
        notSent={t('notSent')}
        notVerified={t('notVerified')}
        onDismiss={close}
        onRequestTarget={requestTarget}
        onSendCode={sendCode}
        onSubmitCode={submitCode}
        open={verifying !== null}
        request={
          verifying === null ? null : (
            <UserContactAddressCard contact={verifying} />
          )
        }
        submit={t('submit')}
        title={t('emailTitle')}
        verifiedDescription={t('emailVerifiedDescription')}
        verifiedTitle={t('emailVerified')}
      />
    </Flex>
  )
}
