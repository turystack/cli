// turystack:file-if workspaces
import { Inject, Injectable } from '@nestjs/common'

import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { Organization } from '@/entities/organization/index.js'
import {
  DEFAULT_WORKSPACE_SLUG,
  type Workspace,
  WorkspaceCreated,
} from '@/entities/workspace/index.js'
import type { CreateWorkspaceInput, CreateWorkspaceOptions } from '@/use-cases/workspace/create-workspace/create-workspace.types.js'

@Injectable()
export class CreateWorkspaceUseCase {
  constructor(
    @InjectRepository('iam_workspace')
    private readonly workspaceRepository: Repository<'iam_workspace'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  @Transactional()
  async execute(input: CreateWorkspaceInput, options: CreateWorkspaceOptions): Promise<Workspace> {
    if (input.is_default) {
      const workspaceCreated = await this.workspaceRepository.insert({
        is_default: true,
        name: input.name,
        organization_id: input.organization_id,
        slug: DEFAULT_WORKSPACE_SLUG,
      }, { reader: options.reader })

      this.publisherService.publish(WorkspaceCreated, workspaceCreated)

      return workspaceCreated
    }

    // The organization's mode is read through the workspace it was born with.
    const landing = await this.workspaceRepository.findFirst({ reader: options.reader,
      where: (fields, { and, eq }) =>
        and(
          eq(fields.organization_id, input.organization_id),
          eq(fields.is_default, true),
        ),
      with: {
        organization: true,
      },
    })

    if (!landing?.organization) {
      throw new iamExceptions.organizationNotFound({
        organization_id: input.organization_id,
      })
    }

    landing.organization.checkIfCanAddWorkspace()

    const slug = Organization.slugify(input.name)
    const slugTaken = await this.workspaceRepository.exists({ reader: options.reader,
      where: (fields, { and, eq }) =>
        and(
          eq(fields.organization_id, input.organization_id),
          eq(fields.slug, slug),
        ),
      withDeleted: true,
    })

    if (slugTaken) {
      throw new iamExceptions.workspaceAlreadyExists()
    }

    const workspaceCreated = await this.workspaceRepository.insert({
      is_default: false,
      name: input.name,
      organization_id: input.organization_id,
      slug,
    }, { reader: options.reader })

    this.publisherService.publish(WorkspaceCreated, workspaceCreated)

    return workspaceCreated
  }
}
