// turystack:file-if workspaces
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import {
  LayoutGridIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from '@turystack/react-icons'
import {
  ActionMenu,
  Button,
  Card,
  Flex,
  Loaded,
  Separator,
} from '@turystack/react-ui'

import { everyWorkspaceQueryOptions } from '@/support/every-row/every-row'

import {
  ApplicationReadFailure,
  ApplicationSettingRow,
  permittedOutcomeOf,
  usePermissionReason,
} from '__SCOPE__/web-ui'
import type { Workspace } from '@/~sdk/types/workspace'
import { WorkspaceDeletion } from '@/features/workspaces/components/workspace-deletion/workspace-deletion'
import { WorkspaceDialog } from '@/features/workspaces/components/workspace-dialog/workspace-dialog'
import { NEW_WORKSPACE } from '@/features/workspaces/support/workspaces/workspaces.constants'
import { useOrganizationProtected } from '@/hooks/use-organization-protected/use-organization-protected'
import { offeredActions } from '@/support/action-offer/action-offer'

export function WorkspaceManagement() {
  const t = useTranslations('iam.workspaces')
  const tApp = useTranslations('app.actions')
  const [opened, setOpened] = useState<string | undefined>(undefined)
  const [deleting, setDeleting] = useState<Workspace | undefined>(undefined)
  const read = usePermissionReason([
    'console:workspace.read',
  ])
  const workspaces = permittedOutcomeOf(
    read,
    useDataOutcome({
      query: useQuery({
        ...everyWorkspaceQueryOptions(),
        enabled: read.enabled,
      }),
    }),
  )
  const create = useOrganizationProtected([
    'console:workspace.create',
  ])
  const update = useOrganizationProtected([
    'console:workspace.update',
  ])
  const remove = useOrganizationProtected([
    'console:workspace.delete',
  ])

  function handleCreate() {
    setOpened(NEW_WORKSPACE)
  }

  function handleCloseDialog() {
    setOpened(undefined)
  }

  function handleCloseDeletion() {
    setDeleting(undefined)
  }

  return (
    <>
      <Flex align="stretch" direction="column" gap="md">
        <Flex justify="end">
          <Button
            disabledReason={create.reason}
            leftSection={<PlusIcon size={16} />}
            onClick={handleCreate}
            size="sm"
          >
            {t('new')}
          </Button>
        </Flex>
        <Loaded
          errorSection={
            workspaces.status === 'error' ? (
              <ApplicationReadFailure
                error={workspaces.error}
                onRetry={workspaces.retry}
              />
            ) : undefined
          }
          outcome={workspaces}
          size="sm"
        >
          {(listed) => (
            <Card>
              <Card.Content>
                <Flex align="stretch" direction="column" gap="md">
                  {listed.map((workspace, index) => (
                    <Flex
                      align="stretch"
                      direction="column"
                      gap="md"
                      key={workspace.workspace_id}
                    >
                      {index > 0 ? <Separator /> : null}
                      <ApplicationSettingRow
                        action={
                          <ActionMenu
                            actions={offeredActions([
                              {
                                disabledReason: update.reason,
                                id: 'rename',
                                label: t('rename'),
                                leftSection: <PencilIcon size={16} />,
                                onSelect: () => setOpened(workspace.workspace_id),
                              },
                              {
                                disabledReason: remove.reason,
                                divided: true,
                                id: 'delete',
                                label: t('delete'),
                                leftSection: <Trash2Icon size={16} />,
                                onSelect: () => setDeleting(workspace),
                                variant: 'destructive',
                                verdict: workspace.can.delete,
                              },
                            ])}
                            ariaLabel={tApp('optionsOf', {
                              name: workspace.name,
                            })}
                          />
                        }
                        icon={<LayoutGridIcon size={16} />}
                        label={workspace.name}
                      />
                    </Flex>
                  ))}
                </Flex>
              </Card.Content>
            </Card>
          )}
        </Loaded>
      </Flex>
      <WorkspaceDialog onClose={handleCloseDialog} openedWorkspaceId={opened} />
      {deleting ? (
        <WorkspaceDeletion
          onClose={handleCloseDeletion}
          open
          workspace={deleting}
        />
      ) : null}
    </>
  )
}
