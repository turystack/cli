import { useTranslations } from 'use-intl'

import {
  Badge,
  Flex,
  Identity,
  Loaded,
  Separator,
  Typography,
} from '@turystack/react-ui'

import type { RoleDetailsProps } from '@/features/platform/components/role-details/role-details.types'
import { PERMISSION_AUDIENCE_OF_KIND } from '@/features/platform/support/roles/roles.constants'
import { usePermissionCatalogue } from '@/features/platform/hooks/use-permission-catalogue/use-permission-catalogue'
// turystack:if localized_content
import { ApplicationReadFailure, PermissionSummary } from '__SCOPE__/web-ui'
// turystack:else
import { ApplicationReadFailure, PermissionSummary, useRoleText } from '__SCOPE__/web-ui'
// turystack:end

export function RoleDetails({ role }: RoleDetailsProps) {
  const t = useTranslations('iam.roles')
  // turystack:if !localized_content
  const { descriptionOf, nameOf } = useRoleText()
  // turystack:end
  const audience = PERMISSION_AUDIENCE_OF_KIND[role.kind]
  const { catalogue: permissions, chosenCountOf } = usePermissionCatalogue()
  const count = chosenCountOf(role)

  return (
    <Flex
      align="stretch"
      direction="column"
      gap="lg"
    >
      <Identity
        // turystack:if localized_content
        description={role.description ?? undefined}
        // turystack:else
        description={descriptionOf(role) ?? undefined}
        // turystack:end
        // turystack:if localized_content
        title={role.name}
        // turystack:else
        title={nameOf(role)}
        // turystack:end
      />
      <Flex
        align="center"
        gap="sm"
        wrap="wrap"
      >
        {role.kind === 'platform' ? null : (
          <Badge
            size="sm"
            variant={role.kind === 'organization' ? 'info' : 'secondary'}
          >
            {role.kind === 'organization'
              ? t('exclusiveRole')
              : t('standardRole')}
          </Badge>
        )}
        {role.organization ? (
          <Typography size="sm">{role.organization.name}</Typography>
        ) : null}
        {count === undefined ? null : (
          <Typography
            size="sm"
            variant="muted"
          >
            {t('permissionCount', {
              count,
            })}
          </Typography>
        )}
      </Flex>
      <Separator />
      <Loaded
        errorSection={
          permissions.status === 'error' ? (
            <ApplicationReadFailure
              error={permissions.error}
              onRetry={permissions.retry}
            />
          ) : undefined
        }
        loadingRows={3}
        outcome={permissions}
        size="sm"
      >
        {(catalogue) => (
          <PermissionSummary
            granted={role.permissions}
            permissions={catalogue.filter(
              (permission) => permission.audience === audience,
            )}
          />
        )}
      </Loaded>
    </Flex>
  )
}
