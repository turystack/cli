// turystack:file-if workspaces && sign_up_form
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { mockMembership } from '@/entities/membership/index.js'
import { mockOrganization } from '@/entities/organization/index.js'
import { FOUNDER_ROLE_KEY, mockRole } from '@/entities/role/index.js'
import { mockSignUpContacts, mockUser, mockUserContacts } from '@/entities/user/index.js'
import { mockWorkspace } from '@/entities/workspace/index.js'
import { SignUpOrchestrator } from '@/orchestrators/user/sign-up/index.js'
import { CreateMembershipUseCase } from '@/use-cases/membership/create-membership/index.js'
import { CreateOrganizationUseCase } from '@/use-cases/organization/create-organization/index.js'
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
// turystack:if sign_up_email_code || sign_up_phone_code
import { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'
// turystack:end
import { VerifySignUpClientUseCase } from '@/use-cases/session/verify-sign-up-client/index.js'
// turystack:if sign_up_email_code || sign_up_phone_code
import { ChangeUserLastSignInUseCase } from '@/use-cases/user/change-user-last-sign-in/index.js'
// turystack:end
import { CreateUserUseCase } from '@/use-cases/user/create-user/index.js'
// turystack:if sign_up_email_code || sign_up_phone_code
import { VerifySignUpUserUseCase } from '@/use-cases/user/verify-sign-up-user/index.js'
// turystack:end
import { CreateWorkspaceUseCase } from '@/use-cases/workspace/create-workspace/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import { OAuthService } from '@turystack/nestjs-oauth'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { SeedIam } from '@/support/iam.seed.js'
import { iamTables } from '@/database.tables.js'
import { ListMembershipsUseCase } from '@/use-cases/membership/list-memberships/index.js'
import { ListOrganizationsUseCase } from '@/use-cases/organization/list-organizations/index.js'
import { GetUserProfileUseCase } from '@/use-cases/user/get-user-profile/index.js'
import { FindAccessProfileUseCase } from '@/use-cases/user/find-access-profile/index.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'

const SYSTEM = {
  reader: systemReader(),
}


// Loaded through the use-cases this composes, which the spec stands in for.
vi.mock('__SCOPE__/oauth-clients', () => ({
  getClient: (id: string) =>
    (
      ({
        backoffice: {
          organizationKind: 'platform',
        },
        console: {
          organizationKind: 'customer',
        },
      }) as Record<
        string,
        {
          organizationKind: 'customer' | 'platform'
        }
      >
    )[id],
}))

const ana = {
  ...mockSignUpContacts('ana@acme.test'),
  locale: 'en',
  name: 'Ana Ribeiro',
  organization_name: 'Acme Viagens',
// turystack:if sign_in_password
  password: 'Sup3rSecret!23',
// turystack:end
  time_zone: 'America/Sao_Paulo',
  transaction_id: 'transaction-1',
} as const

function signUp() {
  const user = mockUser()
  const organization = mockOrganization()
  const founder = mockRole()
  const admitSignUp = {
    execute: vi.fn().mockResolvedValue(undefined),
  }
// turystack:if sign_up_email_code || sign_up_phone_code
  const consumeCode = {
    execute: vi.fn().mockResolvedValue({
      user_id: null,
    }),
  }
  const verifySignUpUser = {
    execute: vi.fn().mockResolvedValue(undefined),
  }
  const changeLastSignIn = {
    execute: vi.fn().mockResolvedValue(user),
  }
// turystack:end
  const registerUser = {
    execute: vi.fn().mockResolvedValue(user),
  }
  const createOrganization = {
    execute: vi.fn().mockResolvedValue(organization),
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
    admitSignUp,
// turystack:if sign_up_email_code || sign_up_phone_code
    changeLastSignIn,
    consumeCode,
    verifySignUpUser,
// turystack:end
    createMembership,
    createOrganization,
    createWorkspace,
    founder,
    getShippedRole,
    organization,
    registerUser,
    signUp: new SignUpOrchestrator(
      admitSignUp as unknown as VerifySignUpClientUseCase,
// turystack:if sign_up_email_code || sign_up_phone_code
      consumeCode as unknown as ConsumeOtpUseCase,
      verifySignUpUser as unknown as VerifySignUpUserUseCase,
      changeLastSignIn as unknown as ChangeUserLastSignInUseCase,
// turystack:end
      registerUser as unknown as CreateUserUseCase,
      createOrganization as unknown as CreateOrganizationUseCase,
      getShippedRole as unknown as GetShippedRoleUseCase,
      createWorkspace as unknown as CreateWorkspaceUseCase,
      createMembership as unknown as CreateMembershipUseCase,
    ),
    user,
  }
}

const FIRST_PAGE = {
  pagination: {
    limit: 20,
    mode: 'page' as const,
    page: 1,
  },
  sort: [
    {
      direction: 'asc' as const,
      field: 'created_at' as const,
    },
  ],
}

describe('SignUpOrchestrator', () => {
  it('opens the account, founds the organization with its default workspace and makes the person its owner', async () => {
    const {
      admitSignUp,
// turystack:if sign_up_email_code || sign_up_phone_code
      consumeCode,
// turystack:end
      createMembership,
      createOrganization,
      createWorkspace,
      founder,
      getShippedRole,
      organization,
      registerUser,
      signUp: orchestrator,
      user,
    } = signUp()

    await expect(orchestrator.execute(ana)).resolves.toEqual({
// turystack:if sign_in_password && sign_up_email_code || sign_in_password && sign_up_phone_code
      method: 'password',
// turystack:end
      organization_id: organization.organization_id,
      user,
    })
    expect(admitSignUp.execute).toHaveBeenCalledWith({
      transaction_id: 'transaction-1',
    })
// turystack:if sign_up_email_code
    expect(consumeCode.execute).toHaveBeenCalledWith({
      code: '482913',
      purpose: 'sign_up',
      target: ana.email,
    }, SYSTEM)
// turystack:end
// turystack:if sign_up_phone_code
    expect(consumeCode.execute).toHaveBeenCalledWith({
      code: '482913',
      purpose: 'sign_up',
      target: ana.phone,
    }, SYSTEM)
// turystack:end
    expect(registerUser.execute).toHaveBeenCalledWith({
      ...mockUserContacts('ana@acme.test'),
// turystack:if sign_up_email_code
      email_verified: true,
// turystack:end
      locale: 'en',
      name: 'Ana Ribeiro',
// turystack:if sign_in_password
      password: 'Sup3rSecret!23',
// turystack:end
      time_zone: 'America/Sao_Paulo',
    }, SYSTEM)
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
      user_id: user.user_id,
    }, SYSTEM)
  })

  it('opens no account through a client that founds no organization, the backoffice’s', async () => {
    const {
      admitSignUp,
      createOrganization,
      registerUser,
      signUp: orchestrator,
    } = signUp()

    admitSignUp.execute.mockRejectedValue(new iamExceptions.signUpClosed())

    await expect(orchestrator.execute(ana)).rejects.toThrow(
      iamExceptions.signUpClosed,
    )
    expect(registerUser.execute).not.toHaveBeenCalled()
    expect(createOrganization.execute).not.toHaveBeenCalled()
  })

// turystack:if sign_up_email_code || sign_up_phone_code
  it('opens no account when a code is refused', async () => {
    const { consumeCode, registerUser, signUp: orchestrator } = signUp()

    consumeCode.execute.mockRejectedValue(new iamExceptions.invalidCode())

    await expect(orchestrator.execute(ana)).rejects.toThrow(
      iamExceptions.invalidCode,
    )
    expect(registerUser.execute).not.toHaveBeenCalled()
  })

  it('asks whose contact it is only after the codes were proved', async () => {
    const { consumeCode, verifySignUpUser, signUp: orchestrator } = signUp()

    consumeCode.execute.mockRejectedValue(new iamExceptions.verificationFailed())

    await expect(orchestrator.execute(ana)).rejects.toThrow(
      iamExceptions.verificationFailed,
    )
    expect(verifySignUpUser.execute).not.toHaveBeenCalled()
  })

  it('gives who already has an account another organization, and changes nothing of the account', async () => {
    const {
      changeLastSignIn,
      createMembership,
      createOrganization,
      verifySignUpUser,
      founder,
      organization,
      registerUser,
      signUp: orchestrator,
      user,
    } = signUp()

    verifySignUpUser.execute.mockResolvedValue(user)

    await expect(orchestrator.execute(ana)).resolves.toEqual({
// turystack:if sign_in_password
      method: 'code',
// turystack:end
      organization_id: organization.organization_id,
      user,
    })
    expect(verifySignUpUser.execute).toHaveBeenCalledWith(
      mockUserContacts('ana@acme.test'),
      SYSTEM,
    )
    expect(changeLastSignIn.execute).toHaveBeenCalledWith({
      user_id: user.user_id,
    }, SYSTEM)
    expect(registerUser.execute).not.toHaveBeenCalled()
    expect(createOrganization.execute).toHaveBeenCalledWith({
      name: 'Acme Viagens',
    }, SYSTEM)
    expect(createMembership.execute).toHaveBeenCalledWith({
      organization_id: organization.organization_id,
      role_id: founder.role_id,
      user_id: user.user_id,
    }, SYSTEM)
  })

// turystack:end
  it('founds nothing when the contact is taken', async () => {
    const {
      createMembership,
      createOrganization,
      registerUser,
      signUp: orchestrator,
    } = signUp()

    registerUser.execute.mockRejectedValue(new iamExceptions.alreadyRegistered())

    await expect(orchestrator.execute(ana)).rejects.toThrow(
      iamExceptions.alreadyRegistered,
    )
    expect(createOrganization.execute).not.toHaveBeenCalled()
    expect(createMembership.execute).not.toHaveBeenCalled()
  })
})

describe('SignUpOrchestrator, on the database', () => {
  // The registry the API reads, with the two clients a project is born with.

  const ana = {
    ...mockSignUpContacts('ana@acme.test'),
    locale: 'en',
    name: 'Ana Ribeiro',
    organization_name: 'Acme Viagens',
// turystack:if sign_in_password
    password: 'Sup3rSecret!23',
// turystack:end
    transaction_id: 'console-transaction',
  } as const

  const oauthService = {
    readTransaction: async (transactionId: string) => ({
      client_id: transactionId === 'backoffice-transaction' ? 'backoffice' : 'console',
    }),
  }

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      VerifySignUpClientUseCase,
      CreateMembershipUseCase,
      CreateOrganizationUseCase,
      CreateWorkspaceUseCase,
      GetUserProfileUseCase,
      GetShippedRoleUseCase,
      ListMembershipsUseCase,
      ListOrganizationsUseCase,
      CreateUserUseCase,
      FindAccessProfileUseCase,
      SeedIam,
      SignUpOrchestrator,
// turystack:if sign_up_email_code || sign_up_phone_code
      ChangeUserLastSignInUseCase,
      VerifySignUpUserUseCase,
      {
        provide: ConsumeOtpUseCase,
        useValue: {
          execute: vi.fn(),
        },
      },
// turystack:end
      {
        provide: OAuthService,
        useValue: oauthService,
      },
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let signUp: SignUpOrchestrator


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    signUp = database.get(SignUpOrchestrator)
  })

  databaseTest('founds the organization with its default workspace and the person as its owner', async () => {
    const { user } = await signUp.execute(ana)
    const memberships = await database.get(ListMembershipsUseCase).execute({
      query: FIRST_PAGE,
      user_id: user.user_id,
    }, SYSTEM)
    const organizationId = memberships.data[0]?.organization.organization_id ?? ''
    const workspaces = await database.repository('iam_workspace')
      .findMany({ ...SYSTEM,
        where: (fields, { eq }) => eq(fields.organization_id, organizationId),
      })

    expect(memberships.data).toEqual([
      expect.objectContaining({
        organization: expect.objectContaining({
          kind: 'customer',
          name: 'Acme Viagens',
          slug: 'acme-viagens',
        }),
        role: expect.objectContaining({
          key: 'owner',
        }),
        status: 'active',
        workspace: null,
      }),
    ])
    expect(workspaces).toEqual([
      expect.objectContaining({
        is_default: true,
        name: 'Acme Viagens',
        slug: 'default',
      }),
    ])
  })

  databaseTest('gives a second organization of the same name the next free slug', async () => {
    await signUp.execute(ana)
    await signUp.execute({
      ...ana,
      ...mockSignUpContacts('bia@acme.test'),
    })

    const organizations = await database.repository('iam_organization')
      .findMany(SYSTEM)

    expect(organizations.map((organization) => organization.slug).sort()).toEqual([
      'acme-viagens',
      'acme-viagens-1',
      'platform',
    ])
  })

  databaseTest('opens no account and founds nothing through the backoffice', async () => {
    await expect(
      signUp.execute({
        ...ana,
        transaction_id: 'backoffice-transaction',
      }),
    ).rejects.toThrow(iamExceptions.signUpClosed)

    const organizations = await database.repository('iam_organization')
      .findMany(SYSTEM)
    const users = await database.repository('iam_user')
      .findMany(SYSTEM)

    expect(organizations.map((organization) => organization.slug)).toEqual([
      'platform',
    ])
    expect(users).toEqual([])
  })

// turystack:if sign_up_email_code || sign_up_phone_code
  databaseTest('gives who already has an account a second organization, keeping the name, the contacts and the credentials', async () => {
    const first = await signUp.execute(ana)
// turystack:if sign_in_password
    const before = await database.repository('iam_user').findById(first.user.user_id, SYSTEM)
// turystack:end
    const second = await signUp.execute({
      ...ana,
// turystack:if email_required
      email: 'ANA@acme.test',
// turystack:end
      name: 'Another Name',
      organization_name: 'Outra',
// turystack:if sign_in_password
      password: 'An0therSecret!23',
// turystack:end
    })
    const stored = await database.repository('iam_user').findMany(SYSTEM)
    const memberships = await database.repository('iam_membership').findMany({ ...SYSTEM,
      where: (fields, { eq }) => eq(fields.user_id, first.user.user_id),
    })

    expect(second).toMatchObject({
// turystack:if sign_in_password
      method: 'code',
// turystack:end
      user: {
        ...mockUserContacts('ana@acme.test'),
        name: 'Ana Ribeiro',
        user_id: first.user.user_id,
      },
    })
    expect(stored).toHaveLength(1)
// turystack:if sign_in_password
    expect(stored[0]?.password_hash).toBe(before?.password_hash)
// turystack:end
    expect(memberships.map((membership) => membership.organization_id).sort()).toEqual(
      [
        first.organization_id,
        second.organization_id,
      ].sort(),
    )
  })

// turystack:if email_required && phone_required
  databaseTest('refuses contacts that belong to two people, and founds nothing', async () => {
    await signUp.execute(ana)
    await signUp.execute({
      ...ana,
      ...mockSignUpContacts('bia@acme.test'),
    })
// turystack:if sign_up_phone_code && email_verification
    // The address counts once its owner proved it.
    await database.repository('iam_user').updateMany({ ...SYSTEM,
      data: {
        email_verified_at: new Date('2026-09-02T10:00:00.000Z'),
      },
      where: (fields, { isNull }) => isNull(fields.email_verified_at),
    })
// turystack:end

    await expect(
      signUp.execute({
        ...ana,
        phone: mockUserContacts('bia@acme.test').phone,
      }),
    ).rejects.toThrow(iamExceptions.alreadyRegistered)

    const memberships = await database.repository('iam_membership').findMany(SYSTEM)

    expect(memberships).toHaveLength(2)
  })

// turystack:end
// turystack:if sign_in_password
  databaseTest('refuses an account whose sign-in is locked', async () => {
    const { user } = await signUp.execute(ana)

    await database.repository('iam_user').updateById(user.user_id, {
      sign_in_unlocks_at: new Date('2100-01-01T00:00:00.000Z'),
    }, SYSTEM)

    await expect(signUp.execute(ana)).rejects.toThrow(
      iamExceptions.alreadyRegistered,
    )
  })

// turystack:end
  databaseTest('refuses the contact of a removed account', async () => {
    const { user } = await signUp.execute(ana)

    await database.repository('iam_user').softDeleteById(user.user_id, SYSTEM)

    await expect(signUp.execute(ana)).rejects.toThrow(
      iamExceptions.alreadyRegistered,
    )
  })
// turystack:else
  databaseTest('refuses a contact that already has an account, and founds nothing', async () => {
    await signUp.execute(ana)

    await expect(
      signUp.execute({
        ...ana,
// turystack:if email_required
        email: 'ANA@acme.test',
// turystack:end
        organization_name: 'Outra',
      }),
    ).rejects.toThrow(iamExceptions.alreadyRegistered)
  })
// turystack:end

  databaseTest('reads the profile, the organizations and the access profile of the founder in one statement each', async () => {
    const { user } = await signUp.execute(ana)
    const [membership] = (
      await database.get(ListMembershipsUseCase).execute({
        query: FIRST_PAGE,
        user_id: user.user_id,
      }, SYSTEM)
    ).data
    const organizationId = membership?.organization.organization_id ?? ''
    const profile = await database.get(GetUserProfileUseCase).execute({
      organization_id: organizationId,
      user_id: user.user_id,
    }, SYSTEM)
    const own = await database.get(ListOrganizationsUseCase).execute({
      current_organization_id: organizationId,
      kind: 'customer',
      member_id: user.user_id,
      query: FIRST_PAGE,
    }, SYSTEM)
    const access = await database
      .get(FindAccessProfileUseCase)
      .resolveProfile(user.user_id)

    expect(profile).toMatchObject({
      organization: {
        name: 'Acme Viagens',
        organization_id: organizationId,
      },
      role: {
        key: 'owner',
      },
      user: {
        ...mockUserContacts('ana@acme.test'),
// turystack:if sign_in_password
        has_password: true,
// turystack:end
      },
      workspace_id: null,
    })
    expect(profile.permissions).toContain('console:member.invite')
    expect(profile.workspaces).toHaveLength(1)
    expect(own.data).toEqual([
      expect.objectContaining({
        current: true,
        organization_id: organizationId,
        role: expect.objectContaining({
          key: 'owner',
        }),
      }),
    ])
    expect(access?.organization_id).toBe(organizationId)
    expect(access?.organization_role?.permission_ids).toContain(
      'console:member.invite',
    )
  })
})
