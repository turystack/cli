// turystack:file-if company
import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
import {
  InjectRepository,
  RecordNotCreatedError,
  type Repository,
} from '@turystack/nestjs-database'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  Organization,
  OrganizationCreated,
} from '@/entities/organization/index.js'
import type { CreateOrganizationInput, CreateOrganizationOptions } from '@/use-cases/organization/create-organization/create-organization.types.js'

@Injectable()
export class CreateOrganizationUseCase {
  constructor(
    @InjectRepository('iam_organization')
    private readonly organizationRepository: Repository<'iam_organization'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  execute(input: CreateOrganizationInput, options: CreateOrganizationOptions): Promise<Organization> {
    const slug = input.slug

    if (slug !== undefined) {
      return this.insert(input.name, slug, options)
    }

    return Organization.retryWhileSlugTaken(async () =>
      this.insert(input.name, await this.freeSlugOf(input.name, options), options),
    )
  }

  private async freeSlugOf(name: string, options: CreateOrganizationOptions): Promise<string> {
    const candidates = Organization.slugCandidates(name)
    const holders = await this.organizationRepository.findMany({ reader: options.reader,
      columns: {
        slug: true,
      },
      where: (fields, { inArray }) => inArray(fields.slug, candidates),
      withDeleted: true,
    })
    const slugsTaken = new Set(holders.map((holder) => holder.slug))

    return (
      candidates.find((candidate) => !slugsTaken.has(candidate)) ??
      `${Organization.slugify(name)}-${this.clockService.timestamp()}`
    )
  }

  // The unique index answers a slug taken since it was read, never a read before the write.
  private async insert(name: string, slug: string, options: CreateOrganizationOptions): Promise<Organization> {
    try {
      const organizationCreated = await this.organizationRepository.upsert({ reader: options.reader,
        data: {
          kind: 'customer',
          name,
          slug,
          status: 'active',
// turystack:if workspaces
          workspace_mode: 'single',
// turystack:end
        },
        target: [
          'slug',
        ],
        where: (_fields, { never }) => never(),
      })

      this.publisherService.publish(OrganizationCreated, organizationCreated)

      return organizationCreated
    } catch (error) {
      if (error instanceof RecordNotCreatedError) {
        throw new iamExceptions.slugTaken()
      }

      throw error
    }
  }
}
