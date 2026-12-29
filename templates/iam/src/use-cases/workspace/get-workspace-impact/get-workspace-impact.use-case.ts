// turystack:file-if workspaces
import { Injectable } from '@nestjs/common'

import { ACTION_IMPACT_SAMPLE_MAX } from '@turystack/fields'
import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import type { GetWorkspaceImpactInput, GetWorkspaceImpactOptions } from '@/use-cases/workspace/get-workspace-impact/get-workspace-impact.types.js'

@Injectable()
export class GetWorkspaceImpactUseCase {
  constructor(
    @InjectRepository('iam_workspace')
    private readonly workspaceRepository: Repository<'iam_workspace'>,
  ) {}

  async execute(input: GetWorkspaceImpactInput, options: GetWorkspaceImpactOptions) {
    const sessionId = input.session_id
    const workspace = await this.workspaceRepository.findFirst({ reader: options.reader,
      where: (fields, { and, eq }) =>
        and(
          eq(fields.workspace_id, input.workspace_id),
          eq(fields.organization_id, input.organization_id),
        ),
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
          with: {
            user: {
              columns: {
                name: true,
              },
            },
          },
        },
        sessions: {
          columns: {
            session_id: true,
          },
          where: (fields, { eq, never }) =>
            sessionId === undefined
              ? never()
              : eq(fields.session_id, sessionId),
        },
      },
    })

    if (!workspace) {
      throw new iamExceptions.workspaceNotFound()
    }

    return {
      action: input.action,
      blocking: workspace.is_default
        ? [
            {
              code: iamExceptions.defaultWorkspace.code,
              count: 1,
            },
          ]
        : [],
      impacted: [
        {
          count: workspace.memberships.length,
          kind: 'membership',
          sample: workspace.memberships
            .slice(0, ACTION_IMPACT_SAMPLE_MAX)
            .map((held) => ({
              id: held.membership_id,
              label: held.user?.name ?? held.membership_id,
            })),
        },
        {
          count: workspace.invitations.length,
          kind: 'invitation',
          sample: workspace.invitations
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
      ].filter((impacted) => impacted.count > 0),
      notice:
        workspace.sessions.length > 0 ? 'iam.leaves_current_workspace' : null,
      reversible: false,
    }
  }
}
