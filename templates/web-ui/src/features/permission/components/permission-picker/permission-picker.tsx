import { CheckCheckIcon, RotateCcwIcon } from '@turystack/react-icons'
import {
  Button,
  Card,
  Checkbox,
  Flex,
  Typography,
} from '@turystack/react-ui'
import { useTranslations } from 'use-intl'

import type { PermissionPickerProps } from '@/features/permission/components/permission-picker/permission-picker.types.js'
import { usePermissionText } from '@/hooks/use-permission-text/use-permission-text.js'
import type { BasePermission } from '@/register.js'
import { chosenPermissionsOf } from '@/support/chosen-permissions/chosen-permissions.js'

function sameKeys(left: readonly string[], right: readonly string[]): boolean {
  const kept = new Set(left)
  const sameSize = kept.size === new Set(right).size
  const everyKept = right.every((key) => kept.has(key))

  return sameSize && everyKept
}

/**
 * The permissions a role grants, picked by group: a card for each group of
 * the catalogue (profile, members, roles…) with its own box that
 * ticks or clears the whole group, and each permission with its title and
 * what it opens. Above them, **Select all** ticks every permission, and
 * **Reset** goes back to what the role holds — each inert with its reason
 * when it would change nothing. What every role gives is not shown, counted
 * or ticked, and a key the catalogue no longer lists stays as it was: the
 * picker never drops what it does not show.
 *
 * ```tsx
 * <PermissionPicker
 *   granted={field.value}
 *   onGrantedChange={field.onChange}
 *   permissions={catalogue}
 *   saved={role.permissions}
 * />
 * ```
 */
export function PermissionPicker<Permission extends BasePermission>({
  granted,
  onGrantedChange,
  permissions,
  saved,
}: PermissionPickerProps<Permission>) {
  const t = useTranslations('iam.permissions')
  const { descriptionOf, groupNameOf, groupsOf, titleOf } = usePermissionText()
  const groups = groupsOf(permissions)
  const offered = chosenPermissionsOf(permissions).map(({ key }) => key)
  const ticked = new Set(granted)
  const every = offered.every((key) => ticked.has(key))
  const unchanged = sameKeys(granted, saved)

  function without(keys: readonly string[]): string[] {
    const dropped = new Set(keys)

    return granted.filter((key) => !dropped.has(key))
  }

  function handleSelectAll() {
    onGrantedChange([
      ...without(offered),
      ...offered,
    ])
  }

  function handleReset() {
    onGrantedChange([
      ...saved,
    ])
  }

  return (
    <Flex
      align="stretch"
      direction="column"
      gap="md"
    >
      <Flex
        gap="sm"
        justify="end"
        wrap="wrap"
      >
        <Button
          disabledReason={unchanged ? t('nothingToReset') : undefined}
          leftSection={<RotateCcwIcon size={16} />}
          onClick={handleReset}
          size="sm"
          variant="ghost"
        >
          {t('reset')}
        </Button>
        <Button
          disabledReason={every ? t('everySelected') : undefined}
          leftSection={<CheckCheckIcon size={16} />}
          onClick={handleSelectAll}
          size="sm"
          variant="outline"
        >
          {t('selectAll')}
        </Button>
      </Flex>
      {groups.map((group) => {
        const keys = group.permissions.map((permission) => permission.key)
        const selected = keys.filter((key) => ticked.has(key))
        const all = selected.length === keys.length
        const some = selected.length > 0

        function handleGroupChange(checked: boolean) {
          onGrantedChange(
            checked
              ? [
                  ...without(keys),
                  ...keys,
                ]
              : without(keys),
          )
        }

        function handleItemsChange(next: string[]) {
          onGrantedChange([
            ...without(keys),
            ...next,
          ])
        }

        return (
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
                <Checkbox
                  checked={all}
                  indeterminate={some && !all}
                  label={groupNameOf(group.group)}
                  onChange={handleGroupChange}
                />
                <Typography
                  size="sm"
                  variant="muted"
                >
                  {t('groupSelected', {
                    selected: selected.length,
                    total: keys.length,
                  })}
                </Typography>
              </Flex>
            </Card.Header>
            <Card.Content>
              <Checkbox.Group
                ariaLabel={groupNameOf(group.group)}
                items={group.permissions.map((permission) => ({
                  description: descriptionOf(permission),
                  label: titleOf(permission),
                  value: permission.key,
                }))}
                onChange={handleItemsChange}
                value={selected}
              />
            </Card.Content>
          </Card>
        )
      })}
    </Flex>
  )
}
