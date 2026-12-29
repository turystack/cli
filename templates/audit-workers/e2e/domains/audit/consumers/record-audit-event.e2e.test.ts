import { describe, expect } from 'vitest'

import { generateId } from '@turystack/fields/id'
import { createHandlerInvoker } from '@turystack/nestjs-events/testing'
import {
  outsideProduction,
  smoke,
  workersStage,
} from '@turystack/nestjs-testing/e2e'

import { OTP_CHANNELS, OTP_PURPOSES } from '__SCOPE__/database'
import { OtpConsumed, UserUpdated } from '__SCOPE__/iam'

const handlers = createHandlerInvoker({
  handlers: {
    'audit.record-audit-event.outside-catalogue': {
      domain: 'adt',
      event: OtpConsumed.name,
      handler: 'RecordAuditEventHandler',
      source: 'eventbridge-sqs',
    },
    'audit.record-audit-event.user-updated': {
      domain: 'adt',
      event: UserUpdated.name,
      handler: 'RecordAuditEventHandler',
      source: 'eventbridge-sqs',
    },
  },
  project: '__PROJECT__',
  stage: workersStage(),
  target: 'stage',
})

function codeConsumed() {
  const otpId = generateId('otp')

  return {
    attempts: 0,
    channel: OTP_CHANNELS[0],
    consumed_at: new Date('2026-12-12T10:00:00.000Z'),
    created_at: new Date('2026-12-12T09:59:00.000Z'),
    expires_at: new Date('2026-12-12T10:10:00.000Z'),
    identifier: `${otpId}#consumed`,
    otp_id: otpId,
    purpose: OTP_PURPOSES[0],
    target: '+5548999990000',
    user_id: null,
  }
}

describe('RecordAuditEventHandler (e2e)', () => {
  smoke.runIf(outsideProduction())(
    'acknowledges a fact no action of the catalogue records, delivered twice @duplicate-delivery',
    async () => {
      const payload = codeConsumed()

      for (const attempt of [
        1,
        2,
      ]) {
        const invocation = await handlers.invoke(
          'audit.record-audit-event.outside-catalogue',
          {
            payload,
          },
        )

        expect(invocation.batch_item_failures, `delivery ${attempt}`).toEqual(
          [],
        )
        expect(invocation.error).toBeUndefined()
      }
    },
  )

  smoke.runIf(outsideProduction())(
    'hands back to the queue a catalogued fact whose data breaks its contract, never recording it',
    async () => {
      const invocation = await handlers.invoke(
        'audit.record-audit-event.user-updated',
        {
          payload: {
            identifier: `${generateId('usr')}#2026-12-12T10:00:00.000Z`,
          },
        },
      )

      expect(invocation.batch_item_failures).toHaveLength(1)
    },
  )
})
