// turystack:file-if workspaces
import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import type { Workspace } from '@/entities/workspace/index.js'
import type { GetWorkspaceInput, GetWorkspaceOptions } from '@/use-cases/workspace/get-workspace/get-workspace.types.js'

@Injectable()
export class GetWorkspaceUseCase {
  constructor(
    @InjectRepository('iam_workspace')
    private readonly workspaceRepository: Repository<'iam_workspace'>,
  ) {}

  async execute(input: GetWorkspaceInput, options: GetWorkspaceOptions): Promise<Workspace> {
    return this.workspaceRepository.findFirstOrThrow(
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
  }
}
