import { Card, EmptyState, Flex, Typography } from '@turystack/react-ui'
import { useTranslations } from 'use-intl'

import type { PermissionSummaryProps } from '@/features/permission/components/permission-summary/permission-summary.types.js'
import { usePermissionText } from '@/hooks/use-permission-text/use-permission-text.js'
import type { BasePermission } from '@/register.js'

/**
 * What a role grants, read back: the granted permissions grouped as the
 * picker groups them, a card for each group that grants something, with how
 * many of the group it holds and each permission's title and description.
 * A role that grants nothing says so.
 *
 * ```tsx
 * <PermissionSummary granted={role.permissions} permissions={catalogue} />
 * ```
 */
export function PermissionSummary<Permission extends BasePermission>({
  granted,
  permissions,
}: PermissionSummaryProps<Permission>) {
  const t = useTranslations('iam.permissions')
  const { descriptionOf, groupNameOf, groupsOf, titleOf } = usePermissionText()
  const held = new Set(granted)
  const groups = groupsOf(permissions)
    .map((group) => ({
      ...group,
      granted: group.permissions.filter((permission) =>
        held.has(permission.key),
      ),
    }))
    .filter((group) => group.granted.length > 0)

  if (groups.length === 0) {
    return (
      <EmptyState
        bordered="dashed"
        size="sm"
        title={t('none')}
      />
    )
  }

  return (
    <Flex
      align="stretch"
      direction="column"
      gap="md"
    >
      {groups.map((group) => (
        <Card
          key={group.group}
          size="sm"
        >
          <Card.Header bordered>
            <Flex
              align="center"
              gap="md"
              justify="between"
            >
              <Typography
                size="sm"
                weight="medium"
              >
                {groupNameOf(group.group)}
              </Typography>
              <Typography
                size="sm"
                variant="muted"
              >
                {t('groupSelected', {
                  selected: group.granted.length,
                  total: group.permissions.length,
                })}
              </Typography>
            </Flex>
          </Card.Header>
          <Card.Content>
            <Flex
              align="stretch"
              direction="column"
              gap="sm"
            >
              {group.granted.map((permission) => (
                <Flex
                  align="stretch"
                  direction="column"
                  gap="none"
                  key={permission.key}
                >
                  <Typography size="sm">{titleOf(permission)}</Typography>
                  <Typography
                    size="sm"
                    variant="muted"
                  >
                    {descriptionOf(permission)}
                  </Typography>
                </Flex>
              ))}
            </Flex>
          </Card.Content>
        </Card>
      ))}
    </Flex>
  )
}
