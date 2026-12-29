import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import { Trash2Icon } from '@turystack/react-icons'
import { ActionImpact, Button, Card } from '@turystack/react-ui'
import { useTranslations } from 'use-intl'

import type { UserAccountDeletionCardProps } from '@/features/account/components/user-account-deletion-card/user-account-deletion-card.types.js'
import { usePermissionReason } from '@/hooks/use-permission-reason/use-permission-reason.js'
import { reportError } from '@/support/report-error/report-error.js'
import { ApplicationSettingRow } from '@/ui/application-setting-row/application-setting-row.js'

/**
 * The end of the person's profile: deleting their own account, confirmed over
 * what it reaches. What forbids it is said there, and nothing is confirmed.
 */
export function UserAccountDeletionCard({
  audience,
  impact,
  onDeleteAccount,
  onOpenChange,
  open,
}: UserAccountDeletionCardProps) {
  const t = useTranslations('iam.profile.deletion')
  const errorText = useErrorText()
  const remove = usePermissionReason([
    `${audience}:profile.delete_account`,
  ])

  function kindLabel(kind: string, count: number) {
    switch (kind) {
      // turystack:if company
      case 'organization':
        return t('kinds.organization', {
          count,
        })
      // turystack:end
      case 'session':
        return t('kinds.session', {
          count,
        })
      default:
        return t('kinds.other', {
          count,
        })
    }
  }

  function blockingLabel(code: string) {
    return errorText.reasonOf({
      allowed: false,
      reason: code,
    })
  }

  function handleOpen() {
    onOpenChange(true)
  }

  function handleClose() {
    onOpenChange(false)
  }

  async function handleConfirmDelete() {
    try {
      await onDeleteAccount()
    } catch (error) {
      const unexpected = isUnexpected(error)

      if (unexpected) {
        reportError(error)
      }

      throw new Error(errorText(error))
    }
  }

  return (
    <>
      <Card>
        <Card.Content>
          <ApplicationSettingRow
            action={
              <Button
                disabledReason={remove.reason}
                loading={remove.loading}
                onClick={handleOpen}
                size="sm"
                variant="destructive"
              >
                {t('delete')}
              </Button>
            }
            description={t('description')}
            icon={<Trash2Icon size={16} />}
            label={t('delete')}
          />
        </Card.Content>
      </Card>
      <ActionImpact
        action="delete_account"
        blockingLabel={blockingLabel}
        confirmProps={{
          variant: 'destructive',
        }}
        confirmText={t('delete')}
        description={t('description')}
        impact={impact}
        kindLabel={kindLabel}
        onClose={handleClose}
        onConfirm={handleConfirmDelete}
        open={open}
        title={t('title')}
      />
    </>
  )
}
