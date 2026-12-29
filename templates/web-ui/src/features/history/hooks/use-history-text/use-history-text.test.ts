// turystack:file-if audit
import { describe, expect, it } from 'vitest'

import { renderHookWithProviders } from '@turystack/react-testing'

import { makeAuditEvent } from '@/support/test/fixtures/history.js'
import { messages } from '@/support/test/messages.js'

import { useHistoryText } from '@/features/history/hooks/use-history-text/use-history-text.js'

const copy = messages.audit

function text() {
  return renderHookWithProviders(() => useHistoryText()).result.current
}

describe('useHistoryText', () => {
  it('says the action, who acted and where', () => {
    const event = makeAuditEvent()

    expect(text().actionOf(event)).toBe(copy.actions.role_updated)
    expect(text().actorOf(event)).toBe('Ana Ribeiro')
    expect(text().clientOf(event)).toBe(copy.clients.__ROLE_APP__)
  })

  it('says a system or a provider where no person acted, and nothing for no application', () => {
    const none = {
      actor: null,
      client: null,
    }

    expect(
      text().actorOf({
        ...none,
        actor_kind: 'system',
      }),
    ).toBe(copy.system)
    expect(
      text().actorOf({
        ...none,
        actor_kind: 'provider',
      }),
    ).toBe(copy.provider)
    expect(text().clientOf(none)).toBeNull()
  })

  it('names what was touched: a person, a thing or an invited address, never an id', () => {
    const { targetOf } = text()

    expect(targetOf(makeAuditEvent())).toBe('Atendimento')
    expect(
      targetOf({
        subject: {
          person_name: 'Caio Lima',
          role_name: 'Member',
        },
      }),
    ).toBe('Caio Lima')
    expect(
      targetOf({
        subject: {
          email: 'bia@acme.test',
          invitation_id: 'ivt_00UTlSh6202t8vJ0IY0zmZdo',
        },
      }),
    ).toBe('bia@acme.test')
    expect(
      targetOf({
        subject: {
          user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
        },
      }),
    ).toBeUndefined()
  })

  it('reads a change from its value before to its value after', () => {
    expect(
      text().changesOf(
        makeAuditEvent({
          changes: {
            description: {
              after: 'Cuida dos chamados',
              before: null,
            },
            name: {
              after: 'Atendimento',
              before: 'Suporte',
            },
          },
        }),
      ),
    ).toEqual([
      {
        field: 'name',
        label: copy.fields.name,
        value: 'Suporte → Atendimento',
      },
      {
        field: 'description',
        label: copy.fields.description,
        value: `${copy.changes.empty} → Cuida dos chamados`,
      },
    ])
  })

  it('says a photo sent, replaced or removed, never its address', () => {
    const address = 'https://files.acme.test/users/usr_1/ana.png'
    const { photo, empty, touched } = copy.changes
    const said = [
      [
        null,
        address,
      ],
      [
        address,
        'https://files.acme.test/users/usr_1/bia.png',
      ],
      [
        address,
        null,
      ],
    ].map(([before, after]) =>
      text().changesOf({
        changes: {
          avatar_url: {
            after,
            before,
          },
        },
        subject: {},
      }),
    )

    expect(said.flat()).toEqual(
      [
        `${empty} → ${photo}`,
        touched,
        `${photo} → ${empty}`,
      ].map((value) => ({
        field: 'avatar_url',
        label: copy.fields.avatar_url,
        value,
      })),
    )
  })

  it('counts the permissions, and says a shipped role in the language of the reader', () => {
    const [role, permissions] = text().changesOf({
      changes: {
        permissions: {
          after: [
            'a',
            'b',
          ],
          before: [
            'a',
          ],
        },
        role_id: {
          after: 'rol_00UTbRnXx02ycDK28bqmNXUm',
          before: 'rol_00UTbRnXx02ycDK28bqmNXUn',
        },
      },
      subject: {
        previous_role_key: 'support',
        previous_role_name: 'Suporte',
        role_key: 'operator',
        role_name: 'Operator',
      },
    })

    expect(role?.value).toBe(
      // turystack:if localized_content
      'Suporte → Operator',
      // turystack:else
      `Suporte → ${messages.iam.shippedRoles.operator.name}`,
      // turystack:end
    )
    expect(permissions?.value).toMatch(/^1 .* → 2 /u)
  })

  it('only says a role changed when its names were not kept', () => {
    const [role] = text().changesOf({
      changes: {
        role_id: {
          after: 'rol_00UTbRnXx02ycDK28bqmNXUm',
          before: 'rol_00UTbRnXx02ycDK28bqmNXUn',
        },
      },
      subject: {},
    })

    expect(role?.value).toBe(copy.changes.touched)
  })

  it('leaves out a field the screen has no words for', () => {
    expect(
      text().changesOf({
        changes: {
          created_at: {
            after: 1,
            before: 0,
          },
        },
        subject: {},
      }),
    ).toEqual([])
  })
  // turystack:if company

  it('says a status in words', () => {
    const [status] = text().changesOf({
      changes: {
        status: {
          after: 'suspended',
          before: 'active',
        },
      },
      subject: {},
    })

    expect(status?.value).toBe(
      `${copy.values.active} → ${copy.values.suspended}`,
    )
  })
  // turystack:end
})
