import { Flex, Typography } from '@turystack/react-ui'

import type { ApplicationSettingRowProps } from '@/ui/application-setting-row/application-setting-row.types.js'

/**
 * One row of a settings list (ux-pattern 09-settings): the setting's mark,
 * its name over what it holds now, an optional status, and the one action
 * that changes it — every row of the settings the same shape, so they
 * read as one list.
 */
export function ApplicationSettingRow({
  action,
  description,
  icon,
  label,
  status,
}: ApplicationSettingRowProps) {
  return (
    <Flex
      align="center"
      gap="md"
      justify="between"
      wrap="wrap"
    >
      <Flex
        align="center"
        gap="sm"
      >
        {icon}
        <Flex
          align="stretch"
          direction="column"
          gap="none"
        >
          <Typography
            size="sm"
            weight="medium"
          >
            {label}
          </Typography>
          {description === undefined ? null : (
            <Typography
              size="sm"
              variant="muted"
            >
              {description}
            </Typography>
          )}
        </Flex>
        {status}
      </Flex>
      {action}
    </Flex>
  )
}
