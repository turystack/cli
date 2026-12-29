// turystack:file-if workspaces
import { Inject, Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import {
  WorkspaceDeleted,
} from '@/entities/workspace/index.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import type { Workspace } from '@/entities/workspace/index.js'
import type { DeleteWorkspaceInput, DeleteWorkspaceOptions } from '@/use-cases/workspace/delete-workspace/delete-workspace.types.js'

@Injectable()
export class DeleteWorkspaceUseCase {
  constructor(
    @InjectRepository('iam_workspace')
    private readonly workspaceRepository: Repository<'iam_workspace'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  async execute(input: DeleteWorkspaceInput, options: DeleteWorkspaceOptions): Promise<Workspace> {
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

    workspace.checkIfCanDelete()

    const workspaceDeleted = await this.workspaceRepository.softDeleteById(
      workspace.workspace_id, { reader: options.reader },
    )

    this.publisherService.publish(WorkspaceDeleted, {
      ...workspaceDeleted,
      identifier: eventIdentifier(workspaceDeleted.workspace_id, workspaceDeleted.updated_at),
    })

    return workspaceDeleted
  }
}
