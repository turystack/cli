import { useTranslations } from 'use-intl'

import { useDisclosure } from '@turystack/react-hooks'
import {
  AtSignIcon,
  Building2Icon,
  // turystack:if workspaces
  LayoutGridIcon,
  // turystack:end
  PencilIcon,
// turystack:if !company_invite_only
  PlusIcon,
// turystack:end
  Trash2Icon,
} from '@turystack/react-icons'
import { Button, Card, Flex, Separator } from '@turystack/react-ui'

import {
  ApplicationSettingRow,
  // turystack:if !workspaces
  usePermissionReason,
  // turystack:end
} from '__SCOPE__/web-ui'
import { OrganizationDeletion } from '@/features/organization/components/organization-deletion/organization-deletion'
import { OrganizationDialog } from '@/features/organization/components/organization-dialog/organization-dialog'
// turystack:if !company_invite_only
import { OrganizationFounding } from '@/features/organization/components/organization-founding/organization-founding'
// turystack:end
import type { OrganizationManagementProps } from '@/features/organization/components/organization-management/organization-management.types'
// turystack:if workspaces
import { useOrganizationProtected } from '@/hooks/use-organization-protected/use-organization-protected'
// turystack:end

export function OrganizationManagement({
  organization,
}: OrganizationManagementProps) {
  const t = useTranslations('iam.organization')
  const editing = useDisclosure()
  const closing = useDisclosure()
  // turystack:if workspaces
  const update = useOrganizationProtected([
  // turystack:else
  const update = usePermissionReason([
  // turystack:end
    'console:organization.update',
  ])
  // turystack:if workspaces
  const remove = useOrganizationProtected([
  // turystack:else
  const remove = usePermissionReason([
  // turystack:end
    'console:organization.delete',
  ])

  return (
    <>
      <Flex align="stretch" direction="column" gap="md">
        <Card>
          <Card.Content>
            <Flex align="stretch" direction="column" gap="md">
              <ApplicationSettingRow
                action={
                  <Button
                    disabledReason={update.reason}
                    leftSection={<PencilIcon size={16} />}
                    onClick={editing.on}
                    size="sm"
                    variant="outline"
                  >
                    {t('edit')}
                  </Button>
                }
                description={organization.name}
                icon={<Building2Icon size={16} />}
                label={t('name')}
              />
              <Separator />
              <ApplicationSettingRow
                description={`@${organization.slug}`}
                icon={<AtSignIcon size={16} />}
                label={t('slug')}
              />
              {/* turystack:if workspaces */}
              <Separator />
              <ApplicationSettingRow
                description={t(`modes.${organization.workspace_mode}`)}
                icon={<LayoutGridIcon size={16} />}
                label={t('modeLabel')}
              />
              {/* turystack:end */}
            </Flex>
          </Card.Content>
        </Card>
        {/* turystack:if !company_invite_only */}
        <Card>
          <Card.Content>
            <ApplicationSettingRow
              action={<OrganizationFounding />}
              description={t('newDescription')}
              icon={<PlusIcon size={16} />}
              label={t('newTitle')}
            />
          </Card.Content>
        </Card>
        {/* turystack:end */}
        <Card>
          <Card.Content>
            <ApplicationSettingRow
              action={
                <Button
                  disabledReason={remove.reason}
                  leftSection={<Trash2Icon size={16} />}
                  onClick={closing.on}
                  size="sm"
                  variant="destructive"
                >
                  {t('delete')}
                </Button>
              }
              description={t('deleteDescription')}
              icon={<Trash2Icon size={16} />}
              label={t('deleteLabel')}
            />
          </Card.Content>
        </Card>
      </Flex>
      <OrganizationDialog
        onClose={editing.off}
        open={editing.value}
        organization={organization}
      />
      <OrganizationDeletion
        onClose={closing.off}
        open={closing.value}
        organization={organization}
      />
    </>
  )
}
