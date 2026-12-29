// turystack:file-if workspaces && open_sign_up
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockMembership } from '@/entities/membership/index.js'
import { mockOrganization } from '@/entities/organization/index.js'
import { FOUNDER_ROLE_KEY, mockRole } from '@/entities/role/index.js'
import { mockWorkspace } from '@/entities/workspace/index.js'
import { CreateOrganizationOrchestrator } from '@/orchestrators/organization/create-organization/index.js'
import type { CreateMembershipUseCase } from '@/use-cases/membership/create-membership/index.js'
import type { CreateOrganizationUseCase } from '@/use-cases/organization/create-organization/index.js'
import type { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
import type { CreateWorkspaceUseCase } from '@/use-cases/workspace/create-workspace/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const USER_ID: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'

function foundOrganization(
  createdOrganization = vi.fn().mockResolvedValue(mockOrganization()),
) {
  const founder = mockRole()
  const createOrganization = {
    execute: createdOrganization,
  }
  const getShippedRole = {
    execute: vi.fn().mockResolvedValue(founder),
  }
  const createWorkspace = {
    execute: vi.fn().mockResolvedValue(mockWorkspace()),
  }
  const createMembership = {
    execute: vi.fn().mockResolvedValue(mockMembership()),
  }

  return {
    createMembership,
    createOrganization,
    createWorkspace,
    founder,
    foundOrganization: new CreateOrganizationOrchestrator(
      createOrganization as unknown as CreateOrganizationUseCase,
      getShippedRole as unknown as GetShippedRoleUseCase,
      createWorkspace as unknown as CreateWorkspaceUseCase,
      createMembership as unknown as CreateMembershipUseCase,
    ),
    getShippedRole,
  }
}

describe('CreateOrganizationOrchestrator', () => {
  it('founds the organization with its default workspace and makes the person its owner', async () => {
    const {
      createMembership,
      createOrganization,
      createWorkspace,
      founder,
      foundOrganization: orchestrator,
      getShippedRole,
    } = foundOrganization()
    const organization = mockOrganization()

    await expect(
      orchestrator.execute({
        name: 'Acme Viagens',
        user_id: USER_ID,
      }, SYSTEM),
    ).resolves.toEqual({
      current: false,
      name: organization.name,
      organization_id: organization.organization_id,
      role: {
        key: founder.key,
        name: founder.name,
        role_id: founder.role_id,
      },
      slug: organization.slug,
      workspace_mode: organization.workspace_mode,
    })
    expect(createOrganization.execute).toHaveBeenCalledWith({
      name: 'Acme Viagens',
    }, SYSTEM)
    expect(getShippedRole.execute).toHaveBeenCalledWith({
      key: FOUNDER_ROLE_KEY,
    }, SYSTEM)
    expect(createWorkspace.execute).toHaveBeenCalledWith({
      is_default: true,
      name: organization.name,
      organization_id: organization.organization_id,
    }, SYSTEM)
    expect(createMembership.execute).toHaveBeenCalledWith({
      organization_id: organization.organization_id,
      role_id: founder.role_id,
      user_id: USER_ID,
    }, SYSTEM)
  })

  it('writes no workspace nor membership when the organization is refused', async () => {
    const { createMembership, createWorkspace, foundOrganization: orchestrator } =
      foundOrganization(
        vi.fn().mockRejectedValue(new iamExceptions.slugTaken()),
      )

    await expect(
      orchestrator.execute({
        name: 'Acme Viagens',
        user_id: USER_ID,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.slugTaken)
    expect(createWorkspace.execute).not.toHaveBeenCalled()
    expect(createMembership.execute).not.toHaveBeenCalled()
  })
})
