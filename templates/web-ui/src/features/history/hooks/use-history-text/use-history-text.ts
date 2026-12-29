// turystack:file-if audit
// turystack:if content_inputs
import { isRecord } from '@turystack/utils'
// turystack:end
import { useTranslations } from 'use-intl'

import { applicationLocaleNames } from '@/support/application-locales/application-locales.constants.js'

import type { HistoryChange } from '@/features/history/hooks/use-history-text/use-history-text.types.js'
import {
  HISTORY_CLIENTS,
  HISTORY_FIELDS,
  // turystack:if company
  HISTORY_VALUES,
  // turystack:end
} from '@/features/history/support/history/history.constants.js'
// turystack:if !localized_content
import { useRoleText } from '@/hooks/use-role-text/use-role-text.js'
// turystack:end
import type { BaseAuditEvent } from '@/register.js'

function textOf(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value : undefined
}

function languageOf(locale: string): string {
  const names: Record<string, string> = applicationLocaleNames

  return names[locale] ?? locale
}

/**
 * An action of the history in the reader's words: who acted, what they did, to
// turystack:if localized_content
 * what, from where and what changed. A role reads as it was written when it
 * happened; an id with no name kept is never shown.
// turystack:else
 * what, from where and what changed. A shipped role reads in the reader's
 * language, by its key; an id with no name kept is never shown.
// turystack:end
 */
export function useHistoryText() {
  const t = useTranslations('audit')
  // turystack:if !localized_content
  const { nameOf } = useRoleText()
  // turystack:end

  function roleOf(
    subject: BaseAuditEvent['subject'],
    prefix: '' | 'previous_',
  ): string | undefined {
    // turystack:if localized_content
    return textOf(subject[`${prefix}role_name`])
    // turystack:else
    const key = textOf(subject[`${prefix}role_key`])
    const name = textOf(subject[`${prefix}role_name`])

    return key === undefined || name === undefined
      ? undefined
      : nameOf({
          key,
          name,
        })
    // turystack:end
  }

  function actionOf({ action }: Pick<BaseAuditEvent, 'action'>): string {
    return t(`actions.${action}`)
  }

  function actorOf(
    event: Pick<BaseAuditEvent, 'actor' | 'actor_kind'>,
  ): string {
    return (
      event.actor?.name ??
      t(event.actor_kind === 'provider' ? 'provider' : 'system')
    )
  }

  function clientOf({ client }: Pick<BaseAuditEvent, 'client'>): string | null {
    const known = HISTORY_CLIENTS.find((named) => named === client)

    return known === undefined ? client : t(`clients.${known}`)
  }

  function targetOf({
    subject,
  }: Pick<BaseAuditEvent, 'subject'>): string | undefined {
    // turystack:if localized_content
    return (
      textOf(subject.person_name) ??
      textOf(subject.name) ??
      textOf(subject.email)
    )
    // turystack:else
    const key = textOf(subject.key)
    const name = textOf(subject.name)

    if (key !== undefined && name !== undefined) {
      return nameOf({
        key,
        name,
      })
    }

    return textOf(subject.person_name) ?? name ?? textOf(subject.email)
    // turystack:end
  }

  function textOfValue(field: HistoryChange['field'], value: unknown): string {
    if (value === null || value === undefined || value === '') {
      return t('changes.empty')
    }

    // turystack:if content_inputs
    if (isRecord(value)) {
      return Object.entries(value)
        .map(([locale, text]) => `${languageOf(locale)}: ${String(text)}`)
        .join(' · ')
    }

    // turystack:end
    if (field === 'permissions') {
      return t('changes.permissions', {
        count: Array.isArray(value) ? value.length : 0,
      })
    }

    if (field === 'avatar_url') {
      return t('changes.photo')
    }

    if (field === 'locale') {
      return languageOf(String(value))
    }

    // turystack:if company
    const known = HISTORY_VALUES.find((named) => named === value)
    const isCode = field === 'status' || known !== undefined

    if (isCode) {
      return known === undefined ? String(value) : t(`values.${known}`)
    }

    // turystack:end
    return String(value)
  }

  function roleChangeOf(subject: BaseAuditEvent['subject']): string {
    const after = roleOf(subject, '')
    const before = roleOf(subject, 'previous_')

    return after === undefined || before === undefined
      ? t('changes.touched')
      : t('changes.fromTo', {
          after,
          before,
        })
  }

  // The address of a photo says nothing to who reads, and a photo replaced has no address left.
  function photoChangeOf({ after, before }: BaseAuditEvent['changes'][string]) {
    const wasEmpty = (after ?? null) === null || (before ?? null) === null

    return wasEmpty
      ? t('changes.fromTo', {
          after: textOfValue('avatar_url', after),
          before: textOfValue('avatar_url', before),
        })
      : t('changes.touched')
  }

  function changeTextOf(
    field: HistoryChange['field'],
    change: BaseAuditEvent['changes'][string],
    subject: BaseAuditEvent['subject'],
  ): string {
    if (field === 'role_id') {
      return roleChangeOf(subject)
    }

    if (field === 'avatar_url') {
      return photoChangeOf(change)
    }

    return t('changes.fromTo', {
      after: textOfValue(field, change.after),
      before: textOfValue(field, change.before),
    })
  }

  function changesOf({
    changes,
    subject,
  }: Pick<BaseAuditEvent, 'changes' | 'subject'>): HistoryChange[] {
    return HISTORY_FIELDS.flatMap((field) => {
      const change = changes[field]

      if (change === undefined) {
        return []
      }

      return [
        {
          field,
          label: t(`fields.${field}`),
          value: changeTextOf(field, change, subject),
        },
      ]
    })
  }

  return {
    actionOf,
    actorOf,
    changesOf,
    clientOf,
    targetOf,
  }
}
