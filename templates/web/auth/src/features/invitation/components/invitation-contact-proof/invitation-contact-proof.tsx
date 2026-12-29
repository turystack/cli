// turystack:file-if invite_link
import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslations } from 'use-intl'
import type { z } from 'zod'

import { Button, Flex, Form, Typography } from '@turystack/react-ui'

import { useSendInvitationCode } from '@/~sdk/invitation/send-invitation-code'
import { useVerifyInvitation } from '@/~sdk/invitation/verify-invitation'
import { verifyInvitationSchema } from '@/~sdk/invitation/verify-invitation.schema'
import type {
  InvitationCodeStepProps,
  InvitationContactProofProps,
} from '@/features/invitation/components/invitation-contact-proof/invitation-contact-proof.types'
import { useRefusal } from '@/hooks/use-refusal/use-refusal'
import type { SentCode } from '@/hooks/use-sent-code/use-sent-code.types'
import { ContactCodeField } from '@/ui/contact-code-field/contact-code-field'
import { RefusalAlert } from '@/ui/refusal-alert/refusal-alert'

const codeValues = verifyInvitationSchema.pick({
  code: true,
})

type CodeValues = z.infer<typeof codeValues>

function InvitationCodeStep({
  clientId,
  destination,
  onProved,
  onSendAgain,
  sentCode,
  token,
}: InvitationCodeStepProps) {
  const t = useTranslations('iam.invitation')
  const verifyInvitation = useVerifyInvitation()
  const form = useForm<CodeValues>({
    defaultValues: {
      code: '',
    },
    resolver: zodResolver(codeValues),
  })
  const refusal = useRefusal({
    clientId,
  })

  async function handleSubmit(values: CodeValues) {
    refusal.clear()

    try {
      const verified = await verifyInvitation.mutateAsync({
        body: {
          code: values.code,
          token,
        },
      })

      onProved(verified.invitation_token)
    } catch (error) {
      refusal.fail(error)
    }
  }

  return (
    <Flex direction="column" gap="md">
      <RefusalAlert
        message={refusal.message}
        onSignInAgain={refusal.onSignInAgain}
      />
      <Form onSubmit={form.handleSubmit(handleSubmit)}>
        <Controller
          control={form.control}
          name="code"
          render={({ field, fieldState }) => (
            <ContactCodeField
              contact={destination}
              invalid={fieldState.invalid}
              label={t('proofCode')}
              onChange={field.onChange}
              onRefused={refusal.show}
              onSendAgain={onSendAgain}
              sentCode={sentCode}
              value={field.value}
            />
          )}
        />
        <Button
          block
          disabledReason={refusal.reason}
          loading={form.formState.isSubmitting}
          type="submit"
        >
          {t('proofSubmit')}
        </Button>
      </Form>
    </Flex>
  )
}

export function InvitationContactProof(properties: InvitationContactProofProps) {
  const t = useTranslations('iam.invitation')
  const sendInvitationCode = useSendInvitationCode()
  const [sentCode, setSentCode] = useState<SentCode>()
  const refusal = useRefusal({
    clientId: properties.clientId,
  })

  function sendCode(): Promise<SentCode> {
    return sendInvitationCode.mutateAsync({
      body: {
        token: properties.token,
      },
    })
  }

  async function handleSend() {
    refusal.clear()

    try {
      setSentCode(await sendCode())
    } catch (error) {
      refusal.fail(error)
    }
  }

  if (sentCode !== undefined) {
    return (
      <InvitationCodeStep
        {...properties}
        onSendAgain={sendCode}
        sentCode={sentCode}
      />
    )
  }

  return (
    <Flex direction="column" gap="md">
      <RefusalAlert
        message={refusal.message}
        onSignInAgain={refusal.onSignInAgain}
      />
      <Typography component="p" size="sm">
        {t('proofDescription', {
          contact: properties.destination,
        })}
      </Typography>
      <Button
        block
        disabledReason={refusal.reason}
        loading={sendInvitationCode.isPending}
        onClick={handleSend}
      >
        {t('proofSend')}
      </Button>
    </Flex>
  )
}
