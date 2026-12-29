import { useTranslations } from 'use-intl'

import { useDisclosure } from '@turystack/react-hooks'
import { useErrorText } from '@turystack/react-i18n'
import { EyeIcon, ShieldUserIcon, UserMinusIcon } from '@turystack/react-icons'
import { ActionMenu } from '@turystack/react-ui'

import { usePermissionReason } from '__SCOPE__/web-ui'

import type { MemberActionsProps } from '@/features/members/components/member-actions/member-actions.types'
import {
  MemberRemovalDialog,
  MemberRoleChangeDialog,
} from '@/features/members/components/member-sheet/member-sheet'
import { offeredActions } from '@/support/action-offer/action-offer'

export function MemberActions({ member, onView }: MemberActionsProps) {
  const t = useTranslations('iam.members')
  const tApp = useTranslations('app.actions')
  const errorText = useErrorText()
  const changing = useDisclosure()
  const removing = useDisclosure()
  const changeRole = usePermissionReason([
    'backoffice:member.change_role',
  ])
  const remove = usePermissionReason([
    'backoffice:member.remove',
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
        key={`${member.__MEMBER_IDENTIFIER__}:${member.role.role_id}`}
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
