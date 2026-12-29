import { useTranslations } from 'use-intl'

import { useDisclosure } from '@turystack/react-hooks'
import { useErrorText } from '@turystack/react-i18n'
import { EyeIcon, ShieldUserIcon, UserMinusIcon } from '@turystack/react-icons'
import { ActionMenu } from '@turystack/react-ui'

// turystack:if !workspaces
import { usePermissionReason } from '__SCOPE__/web-ui'
// turystack:end
import type { MembershipActionsProps } from '@/features/members/components/membership-actions/membership-actions.types'
import {
  MemberRemovalDialog,
  MemberRoleChangeDialog,
} from '@/features/members/components/membership-sheet/membership-sheet'
// turystack:if workspaces
import { useOrganizationProtected } from '@/hooks/use-organization-protected/use-organization-protected'
// turystack:end
import { offeredActions } from '@/support/action-offer/action-offer'

export function MembershipActions({ member, onView }: MembershipActionsProps) {
  const t = useTranslations('iam.members')
  const tApp = useTranslations('app.actions')
  const errorText = useErrorText()
  const changing = useDisclosure()
  const removing = useDisclosure()
  // turystack:if workspaces
  const changeRole = useOrganizationProtected([
  // turystack:else
  const changeRole = usePermissionReason([
  // turystack:end
    'console:member.change_role',
  ])
  // turystack:if workspaces
  const remove = useOrganizationProtected([
  // turystack:else
  const remove = usePermissionReason([
  // turystack:end
    'console:member.remove',
  ])

  return (
    <>
      <ActionMenu
        actions={offeredActions([
          {
            id: 'view',
            label: tApp('viewDetails'),
            leftSection: <EyeIcon size={16} />,
            onSelect: () => onView(member),
          },
          {
            disabledReason:
              changeRole.reason ?? errorText.reasonOf(member.can.change_role),
            id: 'edit',
            label: t('changeRole'),
            leftSection: <ShieldUserIcon size={16} />,
            onSelect: changing.on,
            verdict: member.can.change_role,
          },
          {
            disabledReason:
              remove.reason ?? errorText.reasonOf(member.can.delete),
            divided: true,
            id: 'remove',
            label: t('removeLabel'),
            leftSection: <UserMinusIcon size={16} />,
            onSelect: removing.on,
            variant: 'destructive',
            verdict: member.can.delete,
          },
        ])}
        ariaLabel={tApp('optionsOf', {
          name: member.user.name,
        })}
      />
      <MemberRoleChangeDialog
        key={`${member.membership_id}:${member.role.role_id}`}
        member={member}
        onClose={changing.off}
        open={changing.value}
      />
      <MemberRemovalDialog
        member={member}
        onClose={removing.off}
        onRemoved={removing.off}
        open={removing.value}
      />
    </>
  )
}
