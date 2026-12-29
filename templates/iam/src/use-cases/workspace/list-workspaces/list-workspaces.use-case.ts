// turystack:file-if workspaces
import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import type { ListWorkspacesInput, ListWorkspacesOptions } from '@/use-cases/workspace/list-workspaces/list-workspaces.types.js'

const COLUMN = {
  created_at: 'created_at',
  name: 'name',
} as const

@Injectable()
export class ListWorkspacesUseCase {
  constructor(
    @InjectRepository('iam_workspace')
    private readonly workspaceRepository: Repository<'iam_workspace'>,
  ) {}

  async execute(input: ListWorkspacesInput, options: ListWorkspacesOptions) {
    const page = await this.workspaceRepository.findPage({ reader: options.reader,
      pagination: input.query.pagination,
      sort: input.query.sort.map((term) => ({
        ...term,
        field: COLUMN[term.field],
      })),
      where: {
        organization_id: input.organization_id,
      },
    })

    return {
      ...page,
      data: page.data.map((workspace) => workspace.describe()),
    }
  }
}
