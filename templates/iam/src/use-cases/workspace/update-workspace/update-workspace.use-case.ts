// turystack:file-if workspaces
import { Inject, Injectable } from '@nestjs/common'

import { InjectRepository, type Repository, Transactional } from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import {
  WorkspaceUpdated,
} from '@/entities/workspace/index.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import type { Workspace } from '@/entities/workspace/index.js'
import type { UpdateWorkspaceInput, UpdateWorkspaceOptions } from '@/use-cases/workspace/update-workspace/update-workspace.types.js'

@Injectable()
export class UpdateWorkspaceUseCase {
  constructor(
    @InjectRepository('iam_workspace')
    private readonly workspaceRepository: Repository<'iam_workspace'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  @Transactional()
  async execute(input: UpdateWorkspaceInput, options: UpdateWorkspaceOptions): Promise<Workspace> {
    const workspace = await this.workspaceRepository.findFirstOrThrow(
      {
        reader: options.reader,
        where: (fields, { and, eq }) =>
          and(
            eq(fields.workspace_id, input.workspace_id),
            eq(fields.organization_id, input.organization_id),
          ),
      },
      () => new iamExceptions.workspaceNotFound(),
    )

    workspace.rename(input.name)

    const workspaceDirty = workspace.isDirty()

    if (!workspaceDirty) {
      return workspace
    }

    const workspaceChanges = workspace.changes()
    const workspaceUpdated = await this.workspaceRepository.update(workspace, { reader: options.reader })

    this.publisherService.publish(WorkspaceUpdated, {
      ...workspaceUpdated,
      changes: workspaceChanges,
      identifier: eventIdentifier(workspaceUpdated.workspace_id, workspaceUpdated.updated_at),
    })

    return workspaceUpdated
  }
}
