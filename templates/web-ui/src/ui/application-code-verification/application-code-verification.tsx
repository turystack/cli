import { type FormEvent, useEffect, useId, useState } from 'react'
import { useTranslations } from 'use-intl'

import { OtpCodeSchema } from '@turystack/fields'
import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import {
  CheckIcon,
  CircleAlertIcon,
  CircleCheckBigIcon,
  InfoIcon,
} from '@turystack/react-icons'
import {
  Alert,
  Box,
  Button,
  Flex,
  Form,
  Modal,
  OTPInput,
  Stepper,
  Typography,
  toast,
  useUnsaved,
} from '@turystack/react-ui'

import { reportError } from '@/support/report-error/report-error.js'
import { useResendCountdown } from '@/hooks/use-resend-countdown/use-resend-countdown.js'
import {
  APPLICATION_CODE_PATTERN,
  APPLICATION_CODE_PLACEHOLDER,
} from '@/ui/application-code-verification/application-code-verification.constants.js'
import type {
  ApplicationCodeDispatch,
  ApplicationCodeEntryStepProps,
  ApplicationCodeRequestStepProps,
  ApplicationCodeVerificationHeaderProps,
  ApplicationCodeVerificationProps,
  ApplicationCodeVerificationStep,
  ApplicationCodeVerifiedStepProps,
} from '@/ui/application-code-verification/application-code-verification.types.js'

/**
 * The code follows the API's rules: the contract builds it from this same
 * schema of `@turystack/fields`.
 */
const applicationCodeSchema = OtpCodeSchema()

function isCompleteCode(code: string): boolean {
  return applicationCodeSchema.safeParse(code).success
}

const STEP_INDEX: Record<ApplicationCodeVerificationStep, number> = {
  code: 1,
  request: 0,
  verified: 2,
}

/**
 * The mark in a tinted tile, the title and why it matters, and the two
 * steps under them — the second one current once the code went out, both
 * checked once the address is proved.
 */
function ApplicationCodeVerificationHeader({
  description,
  mark,
  step,
  title,
}: ApplicationCodeVerificationHeaderProps) {
  const t = useTranslations('app.codeVerification')

  return (
    <Flex
      align="stretch"
      direction="column"
      gap="md"
    >
      <Flex
        align="start"
        gap="md"
      >
        <Box
          bg="muted"
          padding="sm"
          rounded="lg"
        >
          <Typography
            component="span"
            variant="primary"
          >
            {mark}
          </Typography>
        </Box>
        <Flex
          align="stretch"
          direction="column"
          gap="xs"
        >
          <Modal.Header.Title>{title}</Modal.Header.Title>
          <Modal.Header.Description>{description}</Modal.Header.Description>
        </Flex>
      </Flex>
      <Stepper
        active={STEP_INDEX[step]}
        size="sm"
      >
        <Stepper.Step label={t('requestStep')} />
        <Stepper.Step label={t('codeStep')} />
      </Stepper>
    </Flex>
  )
}

/** What the address is and what proving it gives, then "Send code". */
function ApplicationCodeRequestStep({
  highlights,
  onCancel,
  onSend,
  request,
}: ApplicationCodeRequestStepProps) {
  const t = useTranslations('app.codeVerification')
  const [sending, setSending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSending(true)

    try {
      await onSend()
    } finally {
      setSending(false)
    }
  }

  return (
    <Form onSubmit={handleSubmit}>
      {request}
      <Flex
        align="stretch"
        direction="column"
        gap="sm"
      >
        {highlights.map((highlight) => (
          <Flex
            align="center"
            gap="sm"
            key={highlight}
          >
            <Typography
              component="span"
              variant="primary"
            >
              <CheckIcon size={16} />
            </Typography>
            <Typography
              size="sm"
              variant="muted"
            >
              {highlight}
            </Typography>
          </Flex>
        ))}
      </Flex>
      <Flex
        align="stretch"
        direction="column"
        gap="sm"
      >
        <Button
          block
          loading={sending}
          type="submit"
        >
          {t('send')}
        </Button>
        <Button
          block
          onClick={onCancel}
          variant="ghost"
        >
          {t('cancel')}
        </Button>
      </Flex>
    </Form>
  )
}

/**
 * Where the code went, the six cells in the middle, and the way to a new
 * code once the countdown ends. Six digits send themselves; "Verify" stays
 * inert, with what it waits for, until they are there.
 */
function ApplicationCodeEntryStep({
  onCodeChange,
  onResend,
  onSubmitCode,
  resendAvailableAt,
  submit,
  target,
}: ApplicationCodeEntryStepProps) {
  const t = useTranslations('app.codeVerification')
  const codeId = useId()
  const [code, setCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [resending, setResending] = useState(false)
  const countdown = useResendCountdown(resendAvailableAt)
  const complete = isCompleteCode(code)

  useEffect(() => {
    document.getElementById(codeId)?.focus()
  }, [
    codeId,
  ])

  async function check(next: string) {
    setSubmitting(true)

    try {
      const accepted = await onSubmitCode(applicationCodeSchema.parse(next))

      if (!accepted) {
        setCode('')
        onCodeChange('')
        document.getElementById(codeId)?.focus()
      }
    } finally {
      setSubmitting(false)
    }
  }

  function handleChange(next: string | null) {
    const typed = next ?? ''

    setCode(typed)
    onCodeChange(typed)

    const complete = isCompleteCode(typed)

    if (complete && !submitting) {
      void check(typed)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (complete && !submitting) {
      void check(code)
    }
  }

  async function handleResend() {
    setResending(true)

    try {
      const sent = await onResend()

      if (sent) {
        countdown.restart(sent.resend_available_at)
      }
    } finally {
      setResending(false)
    }
  }

  return (
    <Form onSubmit={handleSubmit}>
      <Flex
        align="center"
        direction="column"
        gap="xs"
      >
        <Typography
          align="center"
          size="sm"
          variant="muted"
        >
          {t('sentTo')}
        </Typography>
        <Typography
          align="center"
          weight="semibold"
        >
          {target}
        </Typography>
      </Flex>
      <Flex justify="center">
        <OTPInput
          ariaLabel={t('code')}
          id={codeId}
          onChange={handleChange}
          pattern={APPLICATION_CODE_PATTERN}
          placeholder={APPLICATION_CODE_PLACEHOLDER}
          size="lg"
          value={code}
        />
      </Flex>
      <Flex
        align="stretch"
        direction="column"
        gap="sm"
      >
        <Button
          block
          disabledReason={complete ? undefined : t('codeIncomplete')}
          loading={submitting}
          type="submit"
        >
          {submit}
        </Button>
        <Button
          block
          disabled={countdown.waiting}
          loading={resending}
          onClick={handleResend}
          variant="link"
        >
          {countdown.waiting
            ? t('resendIn', {
                time: countdown.time,
              })
            : t('resend')}
        </Button>
      </Flex>
      <Flex
        align="start"
        gap="sm"
        justify="center"
      >
        <Typography
          component="span"
          variant="muted"
        >
          <InfoIcon size={16} />
        </Typography>
        <Typography
          size="xs"
          variant="muted"
        >
          {t('tip')}
        </Typography>
      </Flex>
    </Form>
  )
}

/** The address proved, said in the dialog, and the one way out. */
function ApplicationCodeVerifiedStep({
  onDone,
  target,
  verifiedDescription,
  verifiedTitle,
}: ApplicationCodeVerifiedStepProps) {
  const t = useTranslations('app.codeVerification')

  return (
    <Flex
      align="stretch"
      direction="column"
      gap="lg"
    >
      <Flex
        align="center"
        direction="column"
        gap="sm"
      >
        <Box
          bg="muted"
          padding="md"
          rounded="full"
        >
          <CircleCheckBigIcon
            color="var(--success)"
            size={32}
          />
        </Box>
        <Typography
          align="center"
          component="h3"
          size="lg"
          weight="semibold"
        >
          {verifiedTitle}
        </Typography>
        <Typography
          align="center"
          weight="medium"
        >
          {target}
        </Typography>
        <Typography
          align="center"
          size="sm"
          variant="muted"
        >
          {verifiedDescription}
        </Typography>
      </Flex>
      <Button
        block
        onClick={onDone}
      >
        {t('done')}
      </Button>
    </Flex>
  )
}

/**
 * The dialog that proves an address belongs to the person (ux-pattern
 * 08-overlays, the owner's decision of 2026-12-02): a header with the
 * subject's mark, what it is for and the two steps; the address and what
 * proving it gives, then "Send code"; the code, sent on its own once the six
 * digits are in, with a resend countdown and a tip; and the success said in
 * the dialog, closed by "Done". A refusal stays inside it, above the step; a
 * failure nobody expected is a toast and a report. Leaving with something
 * typed asks first.
 */
export function ApplicationCodeVerification({
  description,
  highlights,
  mark,
  notSent,
  notVerified,
  onDismiss,
  onRequestTarget,
  onSendCode,
  onSubmitCode,
  open,
  request,
  requestDirty = false,
  submit,
  title,
  verifiedDescription,
  verifiedTitle,
}: ApplicationCodeVerificationProps) {
  const errorText = useErrorText()
  const [step, setStep] = useState<ApplicationCodeVerificationStep>('request')
  const [target, setTarget] = useState('')
  const [resendAvailableAt, setResendAvailableAt] = useState('')
  const [typed, setTyped] = useState(false)
  const [refusal, setRefusal] = useState<string>()

  function close() {
    setStep('request')
    setTarget('')
    setTyped(false)
    setRefusal(undefined)
    onDismiss()
  }

  const unsaved = {
    code: typed,
    request: requestDirty,
    verified: false,
  }[step]
  const [leave, UnsavedDialog] = useUnsaved({
    leaving: open,
    onProceed: close,
    unsaved,
  })

  function handleOpenChange(next: boolean) {
    if (!next) {
      leave()
    }
  }

  function fail(error: unknown, toastTitle: string) {
    const unexpected = isUnexpected(error)

    if (unexpected) {
      reportError(error)
      toast.error(toastTitle, {
        description: errorText(error),
      })

      return
    }

    setRefusal(errorText(error))
  }

  async function send(
    address: string,
  ): Promise<ApplicationCodeDispatch | null> {
    setRefusal(undefined)

    try {
      return await onSendCode(address)
    } catch (error) {
      fail(error, notSent)

      return null
    }
  }

  async function handleSend() {
    setRefusal(undefined)

    let address: string | undefined

    try {
      address = await onRequestTarget()
    } catch (error) {
      fail(error, notSent)

      return
    }

    if (address === undefined) {
      return
    }

    const sent = await send(address)

    if (sent) {
      setTarget(address)
      setResendAvailableAt(sent.resend_available_at)
      setStep('code')
    }
  }

  function handleResend() {
    return send(target)
  }

  function handleCodeChange(code: string) {
    setTyped(code !== '')
  }

  async function handleSubmitCode(code: string): Promise<boolean> {
    setRefusal(undefined)

    try {
      await onSubmitCode(code, target)
      setTyped(false)
      setStep('verified')

      return true
    } catch (error) {
      fail(error, notVerified)

      return false
    }
  }

  return (
    <>
      <Modal
        onChange={handleOpenChange}
        open={open}
      >
        <Modal.Header
          bordered
          closable
        >
          <ApplicationCodeVerificationHeader
            description={description}
            mark={mark}
            step={step}
            title={title}
          />
        </Modal.Header>
        <Modal.Body>
          <Flex
            align="stretch"
            direction="column"
            gap="md"
          >
            {refusal ? (
              <Alert variant="destructive">
                <Alert.Icon>
                  <CircleAlertIcon size={16} />
                </Alert.Icon>
                <Alert.Description>{refusal}</Alert.Description>
              </Alert>
            ) : null}
            {step === 'request' ? (
              <ApplicationCodeRequestStep
                highlights={highlights}
                onCancel={leave}
                onSend={handleSend}
                request={request}
              />
            ) : null}
            {step === 'code' ? (
              <ApplicationCodeEntryStep
                onCodeChange={handleCodeChange}
                onResend={handleResend}
                onSubmitCode={handleSubmitCode}
                resendAvailableAt={resendAvailableAt}
                submit={submit}
                target={target}
              />
            ) : null}
            {step === 'verified' ? (
              <ApplicationCodeVerifiedStep
                onDone={close}
                target={target}
                verifiedDescription={verifiedDescription}
                verifiedTitle={verifiedTitle}
              />
            ) : null}
          </Flex>
        </Modal.Body>
      </Modal>
      {UnsavedDialog()}
    </>
  )
}
