// turystack:file-if open_sign_up
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockMembership } from '@/entities/membership/index.js'
import { mockOrganization } from '@/entities/organization/index.js'
import { FOUNDER_ROLE_KEY, mockRole } from '@/entities/role/index.js'
import { CreateOrganizationOrchestrator } from '@/orchestrators/organization/create-organization/index.js'
import type { CreateMembershipUseCase } from '@/use-cases/membership/create-membership/index.js'
import type { CreateOrganizationUseCase } from '@/use-cases/organization/create-organization/index.js'
import type { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'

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
  const createMembership = {
    execute: vi.fn().mockResolvedValue(mockMembership()),
  }

  return {
    createMembership,
    createOrganization,
    founder,
    foundOrganization: new CreateOrganizationOrchestrator(
      createOrganization as unknown as CreateOrganizationUseCase,
      getShippedRole as unknown as GetShippedRoleUseCase,
      createMembership as unknown as CreateMembershipUseCase,
    ),
    getShippedRole,
  }
}

describe('CreateOrganizationOrchestrator', () => {
  it('founds the organization and makes the person its owner', async () => {
    const {
      createMembership,
      createOrganization,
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
    })
    expect(createOrganization.execute).toHaveBeenCalledWith({
      name: 'Acme Viagens',
    }, SYSTEM)
    expect(getShippedRole.execute).toHaveBeenCalledWith({
      key: FOUNDER_ROLE_KEY,
    }, SYSTEM)
    expect(createMembership.execute).toHaveBeenCalledWith({
      organization_id: organization.organization_id,
      role_id: founder.role_id,
      user_id: USER_ID,
    }, SYSTEM)
  })

  it('writes no membership when the organization is refused', async () => {
    const { createMembership, foundOrganization: orchestrator } =
      foundOrganization(
        vi.fn().mockRejectedValue(new iamExceptions.slugTaken()),
      )

    await expect(
      orchestrator.execute({
        name: 'Acme Viagens',
        user_id: USER_ID,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.slugTaken)
    expect(createMembership.execute).not.toHaveBeenCalled()
  })
})
