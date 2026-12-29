// turystack:file-if company
import { Injectable } from '@nestjs/common'

import { ACTION_IMPACT_SAMPLE_MAX } from '@turystack/fields'
import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import type { GetOrganizationImpactInput, GetOrganizationImpactOptions } from '@/use-cases/organization/get-organization-impact/get-organization-impact.types.js'

@Injectable()
export class GetOrganizationImpactUseCase {
  constructor(
    @InjectRepository('iam_organization')
    private readonly organizationRepository: Repository<'iam_organization'>,
  ) {}

  async execute(input: GetOrganizationImpactInput, options: GetOrganizationImpactOptions) {
    const organization = await this.organizationRepository.findByIdOrThrow(
      input.organization_id,
      () =>
        new iamExceptions.organizationNotFound({
          organization_id: input.organization_id,
        }),
      { reader: options.reader,
        with: {
          invitations: {
            columns: {
// turystack:if invite_to_email
              email: true,
// turystack:end
              invitation_id: true,
// turystack:if invite_to_phone
              phone: true,
// turystack:end
            },
            where: (fields, { eq }) => eq(fields.status, 'pending'),
          },
          memberships: {
            columns: {
              membership_id: true,
            },
            where: (fields, { ne }) => ne(fields.user_id, input.user_id),
            with: {
              user: {
                columns: {
                  name: true,
                },
              },
            },
          },
// turystack:if workspaces
          workspaces: {
            columns: {
              name: true,
              workspace_id: true,
            },
            where: (fields, { eq }) => eq(fields.is_default, false),
          },
// turystack:end
        },
      },
    )

    return {
      action: input.action,
      blocking: [],
      impacted: [
        {
          count: organization.memberships.length,
          kind: 'membership',
          sample: organization.memberships
            .slice(0, ACTION_IMPACT_SAMPLE_MAX)
            .map((held) => ({
              id: held.membership_id,
              label: held.user?.name ?? held.membership_id,
            })),
        },
// turystack:if workspaces
        {
          count: organization.workspaces.length,
          kind: 'workspace',
          sample: organization.workspaces
            .slice(0, ACTION_IMPACT_SAMPLE_MAX)
            .map((workspace) => ({
              id: workspace.workspace_id,
              label: workspace.name,
            })),
        },
        {
          count: organization.invitations.length,
          kind: 'invitation',
          sample: organization.invitations
            .slice(0, ACTION_IMPACT_SAMPLE_MAX)
            .map((invitation) => ({
              id: invitation.invitation_id,
// turystack:if invite_to_email && invite_to_phone
              label: invitation.email ?? invitation.phone ?? '',
// turystack:end
// turystack:if invite_to_email && !invite_to_phone
              label: invitation.email,
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
              label: invitation.phone,
// turystack:end
            })),
        },
// turystack:else
        {
          count: organization.invitations.length,
          kind: 'invitation',
          sample: organization.invitations
            .slice(0, ACTION_IMPACT_SAMPLE_MAX)
            .map((invitation) => ({
              id: invitation.invitation_id,
// turystack:if invite_to_email && invite_to_phone
              label: invitation.email ?? invitation.phone ?? '',
// turystack:end
// turystack:if invite_to_email && !invite_to_phone
              label: invitation.email,
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
              label: invitation.phone,
// turystack:end
            })),
        },
// turystack:end
      ].filter((impacted) => impacted.count > 0),
      notice: 'iam.leaves_current_organization',
      reversible: false,
    }
  }
}
