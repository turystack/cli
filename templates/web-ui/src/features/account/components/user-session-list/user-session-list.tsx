import { useDisclosure } from '@turystack/react-hooks'
import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import { LaptopIcon, LogOutIcon, SmartphoneIcon } from '@turystack/react-icons'
import {
  ActionMenu,
  Badge,
  Button,
  Confirm,
  DateText,
  EmptyState,
  Flex,
  List,
  Typography,
  toast,
} from '@turystack/react-ui'
import { useState } from 'react'
import { useTranslations } from 'use-intl'

import type {
  UserSessionDeviceIconProps,
  UserSessionItemProps,
  UserSessionListProps,
} from '@/features/account/components/user-session-list/user-session-list.types.js'
import { ApplicationReadFailure } from '@/ui/application-read-failure/index.js'
import { ApplicationSettingRow } from '@/ui/application-setting-row/application-setting-row.js'
import type { UserSession } from '@/register.js'
import { usePermissionReason } from '@/hooks/use-permission-reason/use-permission-reason.js'
import { reportError } from '@/support/report-error/report-error.js'

const MOBILE = /\b(?:iOS|iPadOS|Android)\b/u

function UserSessionDeviceIcon({ device }: UserSessionDeviceIconProps) {
  const mobile = MOBILE.test(device ?? '')

  return mobile ? (
    <SmartphoneIcon size={16} />
  ) : (
    <LaptopIcon size={16} />
  )
}

/**
 * Where the person is signed in: a plain list of every active session, the
 * one in use marked, read page after page as the end of the list comes into
 * view — a row says the next page is loading, and the end of the list says
 * so (ux-pattern 09-settings, the owner's decision of 2026-12-02: no card,
 * no table). Signing one out ends it at the API wherever it is — the app's
 * call, which reads the sessions again once it settles. The one in use is
 * read-only here: its sign-out is the account menu's, which also takes this
 * browser back through sign-in. Signing every other one out is the
 * section's own action, above the list.
 */
export function UserSessionList({
  audience,
  onRevokeOtherSessions,
  onRevokeSession,
  sessions,
}: UserSessionListProps) {
  const t = useTranslations('iam.security.sessions')
  const tApp = useTranslations('app.actions')
  const errorText = useErrorText()
  const revoke = usePermissionReason([
    `${audience}:session.revoke`,
  ])
  const revokeOthers = usePermissionReason([
    `${audience}:session.revoke_others`,
  ])
  const [ending, setEnding] = useState<UserSession | null>(null)
  const others = useDisclosure()
  const { failedMore, hasMore, loadingMore, onLoadMore, outcome } = sessions
  const loaded = outcome.status === 'success' ? outcome.data : []
  const onlyCurrent = loaded.every((session) => session.current)
  const alone = outcome.status === 'success' && !hasMore && onlyCurrent

  /** A refusal keeps the dialog open with its words; Confirm shows them. */
  function refuse(error: unknown): never {
    const unexpected = isUnexpected(error)

    if (unexpected) {
      reportError(error)
    }

    throw new Error(errorText(error))
  }

  async function handleConfirmEnd() {
    if (!ending) {
      return
    }

    try {
      await onRevokeSession(ending.session_id)
    } catch (error) {
      refuse(error)
    }

    toast.success(t('ended'))
  }

  async function handleConfirmOthers() {
    let revoked: number

    try {
      revoked = (await onRevokeOtherSessions()).revoked
    } catch (error) {
      refuse(error)
    }

    toast.success(
      t('othersEnded', {
        count: revoked,
      }),
    )
  }

  function handleCloseEnd() {
    setEnding(null)
  }

  function renderSession(session: UserSession) {
    return (
      <UserSessionItem
        endReason={revoke.reason}
        onEnd={setEnding}
        session={session}
      />
    )
  }

  return (
    <Flex
      align="stretch"
      direction="column"
      gap="md"
    >
      <Flex justify="end">
        <Button
          disabledReason={
            revokeOthers.reason ?? (alone ? t('alone') : undefined)
          }
          loading={revokeOthers.loading || outcome.status === 'pending'}
          onClick={others.on}
          size="sm"
          variant="outline"
        >
          {t('others')}
        </Button>
      </Flex>
      <List
        ariaLabel={t('list')}
        divided
        emptySection={
          <EmptyState
            size="sm"
            title={t('empty')}
          />
        }
        errorSection={
          outcome.status === 'error' ? (
            <ApplicationReadFailure
              error={outcome.error}
              onRetry={outcome.retry}
            />
          ) : undefined
        }
        gap="none"
        infinite={{
          endReachedSection: alone ? undefined : t('endReached'),
          error: failedMore,
          errorSection: (
            <Flex
              align="center"
              direction="column"
              gap="xs"
            >
              <Typography
                size="sm"
                variant="muted"
              >
                {t('moreFailed')}
              </Typography>
              <Button
                onClick={onLoadMore}
                size="sm"
                variant="outline"
              >
                {tApp('tryAgain')}
              </Button>
            </Flex>
          ),
          hasMore,
          loadMoreText: t('loadMore'),
          loadingMore,
          loadingMoreText: t('loadingMore'),
          onLoadMore,
        }}
        itemKey="session_id"
        outcome={outcome}
        renderItem={renderSession}
      />
      <Confirm
        confirmProps={{
          variant: 'destructive',
        }}
        confirmText={t('end')}
        description={t('endDescription')}
        onClose={handleCloseEnd}
        onConfirm={handleConfirmEnd}
        open={ending !== null}
        title={t('endTitle', {
          device: ending?.device ?? t('unknownDevice'),
        })}
      />
      <Confirm
        confirmProps={{
          variant: 'destructive',
        }}
        confirmText={t('others')}
        description={t('othersDescription')}
        onClose={others.off}
        onConfirm={handleConfirmOthers}
        open={others.value}
        title={t('othersTitle')}
      />
    </Flex>
  )
}

/**
 * One session: its device, where it was and when it was last used, and on
 * every one but the session in use, the options menu that signs it out.
 */
function UserSessionItem({ endReason, onEnd, session }: UserSessionItemProps) {
  const t = useTranslations('iam.security.sessions')
  const tApp = useTranslations('app.actions')
  const device = session.device ?? t('unknownDevice')

  return (
    <ApplicationSettingRow
      action={
        session.current ? undefined : (
          <ActionMenu
            actions={[
              {
                disabledReason: endReason,
                id: 'end',
                label: t('end'),
                leftSection: <LogOutIcon size={16} />,
                onSelect: () => onEnd(session),
                variant: 'destructive',
              },
            ]}
            ariaLabel={tApp('optionsOf', {
              name: device,
            })}
          />
        )
      }
      description={
        <>
          {session.location === null ? null : `${session.location} · `}
          {t('lastActive')}{' '}
          <DateText
            inheritColor
            size="inherit"
            value={session.last_used_at}
            variant="timestamp"
          />
        </>
      }
      icon={<UserSessionDeviceIcon device={session.device} />}
      label={device}
      status={
        session.current ? (
          <Badge
            size="sm"
            variant="success"
          >
            {t('thisDevice')}
          </Badge>
        ) : undefined
      }
    />
  )
}
