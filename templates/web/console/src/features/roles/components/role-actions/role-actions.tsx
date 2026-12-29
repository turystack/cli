import { useTranslations } from 'use-intl'

import { useDisclosure } from '@turystack/react-hooks'
import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import { EyeIcon, PencilIcon, Trash2Icon } from '@turystack/react-icons'
import { ActionMenu, Confirm, toast } from '@turystack/react-ui'

// turystack:if localized_content
import {
  reportError,
  // turystack:if !workspaces
  usePermissionReason,
  // turystack:end
} from '__SCOPE__/web-ui'
// turystack:else
import {
  reportError,
  // turystack:if !workspaces
  usePermissionReason,
  // turystack:end
  useRoleText,
} from '__SCOPE__/web-ui'
// turystack:end
import { deleteRole } from '@/~sdk/role/delete-role'
import type { RoleActionsProps } from '@/features/roles/components/role-actions/role-actions.types'
// turystack:if workspaces
import { useOrganizationProtected } from '@/hooks/use-organization-protected/use-organization-protected'
// turystack:end
import { offeredActions } from '@/support/action-offer/action-offer'

export function RoleActions({ onEdit, onView, role }: RoleActionsProps) {
  const t = useTranslations('iam.roles')
  // turystack:if !localized_content
  const { nameOf } = useRoleText()
  // turystack:end
  const errorText = useErrorText()
  const tApp = useTranslations('app.actions')
  const deleting = useDisclosure()
  // turystack:if workspaces
  const write = useOrganizationProtected([
  // turystack:else
  const write = usePermissionReason([
  // turystack:end
    'console:role.update',
  ])
  // turystack:if workspaces
  const remove = useOrganizationProtected([
  // turystack:else
  const remove = usePermissionReason([
  // turystack:end
    'console:role.delete',
  ])

  async function handleConfirmDelete() {
    try {
      await deleteRole.fetch({
        role_id: role.role_id,
      })
    } catch (error) {
      const unexpected = isUnexpected(error)

      if (unexpected) {
        reportError(error)
      }

      throw new Error(errorText(error))
    }

    toast.success(
      t('deleted', {
        // turystack:if localized_content
        name: role.name,
        // turystack:else
        name: nameOf(role),
        // turystack:end
      }),
    )
  }

  return (
    <>
      <ActionMenu
        actions={offeredActions([
          {
            id: 'view',
            label: tApp('viewDetails'),
            leftSection: <EyeIcon size={16} />,
            onSelect: () => onView(role),
          },
          {
            disabledReason: write.reason ?? errorText.reasonOf(role.can.update),
            id: 'edit',
            label: t('edit'),
            leftSection: <PencilIcon size={16} />,
            onSelect: () => onEdit(role),
            verdict: role.can.update,
          },
          {
            disabledReason:
              remove.reason ?? errorText.reasonOf(role.can.delete),
            divided: true,
            id: 'delete',
            label: t('delete'),
            leftSection: <Trash2Icon size={16} />,
            onSelect: deleting.on,
            variant: 'destructive',
            verdict: role.can.delete,
          },
        ])}
        ariaLabel={tApp('optionsOf', {
          // turystack:if localized_content
          name: role.name,
          // turystack:else
          name: nameOf(role),
          // turystack:end
        })}
      />
      <Confirm
        confirmProps={{
          variant: 'destructive',
        }}
        confirmText={t('delete')}
        description={t('deleteDescription')}
        onClose={deleting.off}
        onConfirm={handleConfirmDelete}
        open={deleting.value}
        title={t('deleteTitle', {
          // turystack:if localized_content
          name: role.name,
          // turystack:else
          name: nameOf(role),
          // turystack:end
        })}
      />
    </>
  )
}
