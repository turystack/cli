// turystack:file-if workspaces
import { Inject, Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import {
  type Workspace,
  WorkspaceDeleted,
} from '@/entities/workspace/index.js'
import type { DeleteOrganizationWorkspacesInput, DeleteOrganizationWorkspacesOptions } from '@/use-cases/workspace/delete-organization-workspaces/delete-organization-workspaces.types.js'

// Every workspace goes with its organization, the default one included.
@Injectable()
export class DeleteOrganizationWorkspacesUseCase {
  constructor(
    @InjectRepository('iam_workspace')
    private readonly workspaceRepository: Repository<'iam_workspace'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  async execute(input: DeleteOrganizationWorkspacesInput, options: DeleteOrganizationWorkspacesOptions): Promise<Workspace[]> {
    const workspacesDeleted = await this.workspaceRepository.softDeleteMany({ reader: options.reader,
      where: (fields, { eq }) =>
        eq(fields.organization_id, input.organization_id),
    })

    for (const workspace of workspacesDeleted) {
      this.publisherService.publish(WorkspaceDeleted, {
        ...workspace,
        identifier: eventIdentifier(workspace.workspace_id, workspace.updated_at),
      })
    }

    return workspacesDeleted
  }
}
