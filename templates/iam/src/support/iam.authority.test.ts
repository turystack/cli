import { describe, expect, it } from 'vitest'

import {
// turystack:if workspaces
  acrossWorkspaces,
// turystack:end
  actorOf,
// turystack:if company_invite_only
  founderActorOf,
// turystack:end
  organizationRequiredError,
} from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

// turystack:if company_invite_only
import { FOUNDER_PERMISSION_KEYS } from '@/entities/role/index.js'
// turystack:end

// turystack:if workspaces
describe('organizationRequiredError', () => {
  it('answers with the scope code of the domain', () => {
    expect(organizationRequiredError()).toBeInstanceOf(iamExceptions.outOfScope)
  })
})

describe('acrossWorkspaces', () => {
  it.each([
    {
      workspace_id: 'wks_wks000000000000000000000',
    },
    {
      workspace_ids: [
        'wks_wks000000000000000000000',
      ],
    },
    {},
  ])('reads the whole organization, past the workspaces of the session (%o)', (bounds) => {
    expect(
      acrossWorkspaces({
        kind: 'team',
        organization_id: 'org_org000000000000000000000',
        ...bounds,
      }),
    ).toEqual({
      kind: 'team',
      organization_id: 'org_org000000000000000000000',
    })
  })
})
// turystack:else
describe('organizationRequiredError', () => {
  it('answers with the scope code of the domain', () => {
    expect(organizationRequiredError()).toBeInstanceOf(iamExceptions.outOfScope)
  })
})
// turystack:end

// turystack:if company_invite_only
describe('founderActorOf', () => {
  it('reaches as far as the founder of an organization, whatever the operator holds', () => {
    expect(
      founderActorOf({
        organization_id: 'org_org000000000000000000000',
        organization_role: {
          name: 'Support',
          permission_ids: [
            'backoffice:organization.create',
          ],
          role_id: 'rol_role00000000000000000000',
        },
        permission_ids: [],
        user_id: 'usr_ana000000000000000000000',
      }),
    ).toEqual({
      permissions: FOUNDER_PERMISSION_KEYS,
      user_id: 'usr_ana000000000000000000000',
    })
  })
})

// turystack:end
describe('actorOf', () => {
  it('keeps the keys of the organization role the catalogue ships, and drops the rest', () => {
    expect(
      actorOf({
        organization_id: 'org_org000000000000000000000',
        organization_role: {
          name: 'Admin',
          permission_ids: [
            'console:member.read',
            'console:removed.long-ago',
          ],
          role_id: 'rol_role00000000000000000000',
        },
        permission_ids: [],
        user_id: 'usr_ana000000000000000000000',
      }),
    ).toEqual({
      permissions: [
        'console:member.read',
      ],
      user_id: 'usr_ana000000000000000000000',
    })
  })

// turystack:if workspaces
  it('holds the keys of the workspace role, not the organization’s, in a session that acts in a workspace', () => {
    const profile = {
      organization_id: 'org_org000000000000000000000',
      organization_role: {
        name: 'Owner',
        permission_ids: [
          'console:member.read',
          'console:organization.delete',
        ],
        role_id: 'rol_role00000000000000000000',
      },
      user_id: 'usr_ana000000000000000000000',
      workspace_id: 'wks_wks000000000000000000000',
      workspace_role: {
        name: 'Viewer',
        permission_ids: [
          'console:member.read',
        ],
        role_id: 'rol_role00000000000000000001',
        workspace_id: 'wks_wks000000000000000000000',
      },
    } as const

    expect(
      actorOf({
        ...profile,
        organization_role: {
          ...profile.organization_role,
          permission_ids: [
            ...profile.organization_role.permission_ids,
          ],
        },
        workspace_role: {
          ...profile.workspace_role,
          permission_ids: [
            ...profile.workspace_role.permission_ids,
          ],
        },
      }).permissions,
    ).toEqual([
      'console:member.read',
    ])
  })
// turystack:end

  it('holds nothing outside an organization role', () => {
    expect(
      actorOf({
        organization_id: null,
        permission_ids: [],
        user_id: 'usr_ana000000000000000000000',
      }),
    ).toEqual({
      permissions: [],
      user_id: 'usr_ana000000000000000000000',
    })
  })
})
