// turystack:file-if workspaces && sign_in_social
// turystack:if open_sign_up
import type { PrefixedId } from '@turystack/fields'
import { AccessForbiddenException } from '@turystack/nestjs-access'
import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { OAuthService } from '@turystack/nestjs-oauth'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { assert, describe, expect, it, vi } from 'vitest'

import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { SeedIam } from '@/support/iam.seed.js'
// turystack:else
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'
// turystack:end

import { iamExceptions } from '@/support/iam.exceptions.js'

// turystack:if open_sign_up
import { mockMembership } from '@/entities/membership/index.js'
import { mockOrganization } from '@/entities/organization/index.js'
import { FOUNDER_ROLE_KEY, mockRole } from '@/entities/role/index.js'
// turystack:end
// turystack:if open_sign_up
import { mockUser, mockUserContacts } from '@/entities/user/index.js'
// turystack:else
import { mockUser } from '@/entities/user/index.js'
// turystack:end
// turystack:if open_sign_up
import { mockWorkspace } from '@/entities/workspace/index.js'
// turystack:end
import { SignInWithProviderOrchestrator } from '@/orchestrators/user/sign-in-with-provider/index.js'
// turystack:if open_sign_up
import { CreateMembershipUseCase } from '@/use-cases/membership/create-membership/index.js'
import { GetSignInScopeUseCase } from '@/use-cases/membership/get-sign-in-scope/index.js'
import { ListMembershipsByUserIdUseCase } from '@/use-cases/membership/list-memberships-by-user-id/index.js'
import { CreateOrganizationUseCase } from '@/use-cases/organization/create-organization/index.js'
// turystack:end
// turystack:if open_sign_up
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
// turystack:end
// turystack:if email_verification && !sign_up_phone_code
// turystack:if open_sign_up
import { RevokeSessionsUseCase } from '@/use-cases/session/revoke-sessions/index.js'
// turystack:else
import type { RevokeSessionsUseCase } from '@/use-cases/session/revoke-sessions/index.js'
// turystack:end
// turystack:end
// turystack:if open_sign_up && sign_up_phone_code
import { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'
// turystack:end
// turystack:if open_sign_up
import { GetSignInClientUseCase } from '@/use-cases/session/get-sign-in-client/index.js'
import { VerifySignUpClientUseCase } from '@/use-cases/session/verify-sign-up-client/index.js'
// turystack:end
// turystack:if email_proof
// turystack:if open_sign_up
import { CreateUserSocialIdentityUseCase } from '@/use-cases/user-social-identity/create-user-social-identity/index.js'
// turystack:else
import type { CreateUserSocialIdentityUseCase } from '@/use-cases/user-social-identity/create-user-social-identity/index.js'
// turystack:end
// turystack:end
// turystack:if open_sign_up
import { ChangeUserLastSignInUseCase } from '@/use-cases/user/change-user-last-sign-in/index.js'
import { CreateUserUseCase } from '@/use-cases/user/create-user/index.js'
// turystack:end
// turystack:if open_sign_up
import {
  FindSocialUserUseCase,
  type FoundSocialUser,
} from '@/use-cases/user/find-social-user/index.js'
// turystack:else
import type {
  FindSocialUserUseCase,
  FoundSocialUser,
} from '@/use-cases/user/find-social-user/index.js'
// turystack:end
// turystack:if email_verification && !sign_up_phone_code
// turystack:if open_sign_up
import { VerifyUserEmailUseCase } from '@/use-cases/user/verify-user-email/index.js'
// turystack:else
import type { VerifyUserEmailUseCase } from '@/use-cases/user/verify-user-email/index.js'
// turystack:end
// turystack:end
// turystack:if open_sign_up
import { CreateWorkspaceUseCase } from '@/use-cases/workspace/create-workspace/index.js'
// turystack:end

const SYSTEM = {
  reader: systemReader(),
}


// Loaded through the use-cases this composes, which the spec stands in for.
// turystack:if open_sign_up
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
// turystack:else
vi.mock('__SCOPE__/oauth-clients', () => ({
  getClient: () => undefined,
}))
// turystack:end

const profile = {
  email: 'ana@acme.test',
  email_verified: true,
  id: '104729183746501928374',
  name: 'Ana Ribeiro',
  provider: '__SOCIAL_PROVIDER__',
} as const

// turystack:if open_sign_up
const input: Parameters<SignInWithProviderOrchestrator['execute']>[0] = {
  ...profile,
  locale: 'pt-br',
// turystack:if phone_required
  phone: '+5511998877665',
// turystack:end
// turystack:if sign_up_phone_code
  phone_code: '482913',
// turystack:end
  time_zone: 'America/Sao_Paulo',
  transaction_id: 'transaction-1',
} as const
// turystack:else
const input = profile
// turystack:end

function signInWithProvider(found: FoundSocialUser | undefined) {
  const user = mockUser()
// turystack:if open_sign_up
  const organization = mockOrganization({
    name: 'Ana Ribeiro',
  })
  const founder = mockRole()
// turystack:end
  const resolveSocialUser = {
    execute: vi.fn().mockResolvedValue(found),
  }
// turystack:if email_proof
  const createUserSocialIdentity = {
    execute: vi.fn().mockResolvedValue(undefined),
  }
// turystack:end
// turystack:if email_verification && !sign_up_phone_code
  const verifyEmail = {
    execute: vi.fn().mockResolvedValue(user),
  }
  const revokeSessions = {
    execute: vi.fn().mockResolvedValue({
      revoked: 1,
    }),
  }
// turystack:end
// turystack:if open_sign_up
// turystack:if sign_up_phone_code
  const consumeCode = {
    execute: vi.fn().mockResolvedValue({
      user_id: null,
    }),
  }
// turystack:end
  const admitSignUp = {
    execute: vi.fn().mockResolvedValue(undefined),
  }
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
  const getSignInClient = {
    execute: vi.fn().mockResolvedValue({
      organization_kind: 'customer',
    }),
  }
  const listMembershipsByUserId = {
    execute: vi.fn().mockResolvedValue([
      mockMembership(),
    ]),
  }
  const changeLastSignIn = {
    execute: vi.fn().mockResolvedValue(found?.user),
  }
  const createMembership = {
    execute: vi.fn().mockResolvedValue(mockMembership()),
  }
// turystack:end

  return {
// turystack:if open_sign_up
    admitSignUp,
    changeLastSignIn,
// turystack:if sign_up_phone_code
    consumeCode,
// turystack:end
// turystack:end
// turystack:if open_sign_up
    createMembership,
    createOrganization,
// turystack:end
// turystack:if email_proof
    createUserSocialIdentity,
// turystack:end
// turystack:if open_sign_up
    createWorkspace,
// turystack:end
// turystack:if open_sign_up
    founder,
    getShippedRole,
    getSignInClient,
    listMembershipsByUserId,
    organization,
    registerUser,
// turystack:end
    resolveSocialUser,
// turystack:if email_verification && !sign_up_phone_code
    revokeSessions,
// turystack:end
    signInWithProvider: new SignInWithProviderOrchestrator(
      resolveSocialUser as unknown as FindSocialUserUseCase,
// turystack:if email_proof
      createUserSocialIdentity as unknown as CreateUserSocialIdentityUseCase,
// turystack:end
// turystack:if email_verification && !sign_up_phone_code
      verifyEmail as unknown as VerifyUserEmailUseCase,
      revokeSessions as unknown as RevokeSessionsUseCase,
// turystack:end
// turystack:if open_sign_up
// turystack:if sign_up_phone_code
      consumeCode as unknown as ConsumeOtpUseCase,
// turystack:end
      admitSignUp as unknown as VerifySignUpClientUseCase,
      registerUser as unknown as CreateUserUseCase,
      createOrganization as unknown as CreateOrganizationUseCase,
      getShippedRole as unknown as GetShippedRoleUseCase,
      createWorkspace as unknown as CreateWorkspaceUseCase,
      getSignInClient as unknown as GetSignInClientUseCase,
      listMembershipsByUserId as unknown as ListMembershipsByUserIdUseCase,
      changeLastSignIn as unknown as ChangeUserLastSignInUseCase,
      createMembership as unknown as CreateMembershipUseCase,
// turystack:end
    ),
    user,
// turystack:if email_verification && !sign_up_phone_code
    verifyEmail,
// turystack:end
  }
}

describe('SignInWithProviderOrchestrator', () => {
  it('signs in the account the provider identity resolves to, founding nothing', async () => {
    const ana = mockUser()
    const {
// turystack:if open_sign_up
      admitSignUp,
      createOrganization,
// turystack:end
// turystack:if email_proof
      createUserSocialIdentity,
// turystack:end
// turystack:if open_sign_up
      registerUser,
// turystack:end
      resolveSocialUser,
      signInWithProvider: orchestrator,
    } = signInWithProvider({
      linkNeeded: false,
      user: ana,
    })

// turystack:if open_sign_up
    await expect(orchestrator.execute(input)).resolves.toEqual({
      user: ana,
    })
// turystack:else
    await expect(orchestrator.execute(input)).resolves.toBe(ana)
// turystack:end
    expect(resolveSocialUser.execute).toHaveBeenCalledWith(profile, SYSTEM)
// turystack:if email_proof
    expect(createUserSocialIdentity.execute).not.toHaveBeenCalled()
// turystack:end
// turystack:if open_sign_up
    expect(registerUser.execute).not.toHaveBeenCalled()
    expect(createOrganization.execute).not.toHaveBeenCalled()
    expect(admitSignUp.execute).not.toHaveBeenCalled()
// turystack:end
  })

// turystack:if email_proof
  it('links the identity to the account holding the vouched address, then signs it in', async () => {
    const ana = mockUser({
      email_verified_at: new Date('2026-09-02T10:00:00.000Z'),
    })
    const {
      createUserSocialIdentity,
// turystack:if open_sign_up
      registerUser,
// turystack:end
// turystack:if email_verification && !sign_up_phone_code
      revokeSessions,
// turystack:end
      signInWithProvider: orchestrator,
// turystack:if email_verification && !sign_up_phone_code
      verifyEmail,
// turystack:end
    } = signInWithProvider({
      linkNeeded: true,
      user: ana,
    })

// turystack:if open_sign_up
    await expect(orchestrator.execute(input)).resolves.toEqual({
      user: ana,
    })
// turystack:else
    await expect(orchestrator.execute(input)).resolves.toBe(ana)
// turystack:end
    expect(createUserSocialIdentity.execute).toHaveBeenCalledWith({
      profile,
      user_id: ana.user_id,
    }, SYSTEM)
// turystack:if open_sign_up
    expect(registerUser.execute).not.toHaveBeenCalled()
// turystack:end
// turystack:if email_verification && !sign_up_phone_code
    expect(verifyEmail.execute).not.toHaveBeenCalled()
    expect(revokeSessions.execute).not.toHaveBeenCalled()
// turystack:end
  })

// turystack:end
// turystack:if email_verification && !sign_up_phone_code
  it('takes the account from whoever opened it without proving the address: password dropped, sessions ended', async () => {
    const ana = mockUser({
      email_verified_at: null,
    })
    const {
      revokeSessions,
      signInWithProvider: orchestrator,
      verifyEmail,
    } = signInWithProvider({
      linkNeeded: true,
      user: ana,
    })

    await orchestrator.execute(input)

    expect(verifyEmail.execute).toHaveBeenCalledWith({
      drop_password: true,
      user_id: ana.user_id,
    }, SYSTEM)
    expect(revokeSessions.execute).toHaveBeenCalledWith({
      reason: 'password_changed',
      user_id: ana.user_id,
    }, SYSTEM)
  })

// turystack:end
// turystack:if open_sign_up
  it('opens an account for a new identity and founds its organization, named after the person, with them as owner', async () => {
    const {
      admitSignUp,
// turystack:if sign_up_phone_code
      consumeCode,
// turystack:end
      createMembership,
      createOrganization,
      createWorkspace,
      founder,
      getShippedRole,
      organization,
      registerUser,
      signInWithProvider: orchestrator,
      user,
    } = signInWithProvider(undefined)

    await expect(orchestrator.execute(input)).resolves.toEqual({
      organization_id: organization.organization_id,
      user,
    })
    expect(admitSignUp.execute).toHaveBeenCalledWith({
      transaction_id: 'transaction-1',
    })
// turystack:if sign_up_phone_code
    expect(consumeCode.execute).toHaveBeenCalledWith({
      code: '482913',
      purpose: 'sign_up',
      target: '+5511998877665',
    }, SYSTEM)
// turystack:end
    expect(registerUser.execute).toHaveBeenCalledWith({
      locale: 'pt-br',
// turystack:if phone_required
      phone: '+5511998877665',
// turystack:end
      social_identity: profile,
      time_zone: 'America/Sao_Paulo',
    }, SYSTEM)
    expect(createOrganization.execute).toHaveBeenCalledWith({
      name: user.name,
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

  it('founds the organization of an account that belongs nowhere, as of a new one', async () => {
    const ana = mockUser()
    const {
      changeLastSignIn,
      createMembership,
      createOrganization,
      founder,
      getSignInClient,
      listMembershipsByUserId,
      organization,
      registerUser,
      signInWithProvider: orchestrator,
    } = signInWithProvider({
      linkNeeded: false,
      user: ana,
    })

    listMembershipsByUserId.execute.mockResolvedValue([])

    await expect(orchestrator.execute(input)).resolves.toEqual({
      organization_id: organization.organization_id,
      user: ana,
    })
    expect(getSignInClient.execute).toHaveBeenCalledWith({
      transaction_id: 'transaction-1',
    })
    expect(registerUser.execute).not.toHaveBeenCalled()
    expect(createOrganization.execute).toHaveBeenCalledWith({
      name: ana.name,
    }, SYSTEM)
    expect(createMembership.execute).toHaveBeenCalledWith({
      organization_id: organization.organization_id,
      role_id: founder.role_id,
      user_id: ana.user_id,
    }, SYSTEM)
    // The write that makes a repeated request wait comes before the read that finds the organization.
    expect(changeLastSignIn.execute.mock.invocationCallOrder[0]).toBeLessThan(
      listMembershipsByUserId.execute.mock.invocationCallOrder[0] ?? 0,
    )
  })

  it('founds nothing through a client that serves no customer, whatever the account belongs to', async () => {
    const ana = mockUser()
    const {
      createOrganization,
      getSignInClient,
      listMembershipsByUserId,
      signInWithProvider: orchestrator,
    } = signInWithProvider({
      linkNeeded: false,
      user: ana,
    })

    getSignInClient.execute.mockResolvedValue({
      organization_kind: 'platform',
    })
    listMembershipsByUserId.execute.mockResolvedValue([])

    await expect(orchestrator.execute(input)).resolves.toEqual({
      user: ana,
    })
    expect(createOrganization.execute).not.toHaveBeenCalled()
  })

// turystack:if phone_required
  it('asks a new person for the number the provider does not say, and opens nothing', async () => {
    const { registerUser, signInWithProvider: orchestrator } =
      signInWithProvider(undefined)

    await expect(
      orchestrator.execute({
        ...input,
        phone: undefined,
      }),
    ).rejects.toThrow(iamExceptions.phoneRequired)
    expect(registerUser.execute).not.toHaveBeenCalled()
  })

// turystack:end
  it('opens no account for a new identity through a client that founds no organization', async () => {
    const {
      admitSignUp,
      createOrganization,
      registerUser,
      signInWithProvider: orchestrator,
    } = signInWithProvider(undefined)

    admitSignUp.execute.mockRejectedValue(new iamExceptions.signUpClosed())

    await expect(orchestrator.execute(input)).rejects.toThrow(
      iamExceptions.signUpClosed,
    )
    expect(registerUser.execute).not.toHaveBeenCalled()
    expect(createOrganization.execute).not.toHaveBeenCalled()
  })

// turystack:else
  it('opens no account: an identity none holds is refused', async () => {
    const { signInWithProvider: orchestrator } = signInWithProvider(undefined)

    await expect(orchestrator.execute(input)).rejects.toThrow(
      iamExceptions.signUpClosed,
    )
  })

// turystack:end
  it('opens nothing when the identity belongs to a removed account', async () => {
    const {
// turystack:if open_sign_up
      registerUser,
// turystack:end
      resolveSocialUser,
      signInWithProvider: orchestrator,
    } = signInWithProvider(undefined)

    resolveSocialUser.execute.mockRejectedValue(
      new iamExceptions.invalidCredentials(),
    )

    await expect(orchestrator.execute(input)).rejects.toThrow(
      iamExceptions.invalidCredentials,
    )
// turystack:if open_sign_up
    expect(registerUser.execute).not.toHaveBeenCalled()
// turystack:end
  })
})
// turystack:if open_sign_up

describe('SignInWithProviderOrchestrator, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ChangeUserLastSignInUseCase,
      CreateMembershipUseCase,
      CreateOrganizationUseCase,
      CreateUserUseCase,
      CreateWorkspaceUseCase,
      FindSocialUserUseCase,
      GetShippedRoleUseCase,
      GetSignInClientUseCase,
      GetSignInScopeUseCase,
      ListMembershipsByUserIdUseCase,
      SeedIam,
      SignInWithProviderOrchestrator,
      VerifySignUpClientUseCase,
// turystack:if email_proof
      CreateUserSocialIdentityUseCase,
// turystack:end
// turystack:if email_verification && !sign_up_phone_code
      RevokeSessionsUseCase,
      VerifyUserEmailUseCase,
// turystack:end
// turystack:if sign_up_phone_code
      {
        provide: ConsumeOtpUseCase,
        useValue: {
          execute: vi.fn(),
        },
      },
// turystack:end
      {
        provide: OAuthService,
        useValue: {
          readTransaction: async (transactionId: string) => ({
            client_id:
              transactionId === 'backoffice-transaction' ? 'backoffice' : 'console',
          }),
        },
      },
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase

  databaseTest.beforeEach(({ database: caseDatabase }) => {
    database = caseDatabase
  })

  function signIn(transactionId = 'console-transaction') {
    return database.get(SignInWithProviderOrchestrator).execute({
      ...input,
      transaction_id: transactionId,
    })
  }

  /** An account the provider already signs in, under a name of its own. */
  async function account() {
    const user = await database.repository('iam_user').insert({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Souza',
    }, SYSTEM)

    await database.repository('iam_user_social_identity').insert({
      provider: profile.provider,
      provider_email: profile.email,
      provider_user_id: profile.id,
      user_id: user.user_id,
    }, SYSTEM)

    return user
  }

  async function roleOf(key: string) {
    const role = await database.repository('iam_role').findFirst({ ...SYSTEM,
      where: (fields, { and, eq, isNull }) =>
        and(eq(fields.key, key), isNull(fields.organization_id)),
    })

    assert(role, `no shipped role ${key}`)

    return role.role_id
  }

  async function memberOf(
    userId: PrefixedId<'usr'>,
    status: 'active' | 'suspended' = 'active',
  ) {
    const organization = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: 'Acme Viagens',
      slug: 'acme-viagens',
      status,
      workspace_mode: 'multi',
    }, SYSTEM)

    await database.repository('iam_membership').insert({
      organization_id: organization.organization_id,
      role_id: await roleOf('member'),
      status: 'active',
      user_id: userId,
    }, SYSTEM)

    return organization.organization_id
  }

  async function operate(userId: PrefixedId<'usr'>) {
    const platform = await database.repository('iam_organization').findFirst({ ...SYSTEM,
      where: (fields, { eq }) => eq(fields.kind, 'platform'),
    })

    assert(platform, 'the platform was not seeded')
    await database.repository('iam_membership').insert({
      organization_id: platform.organization_id,
      role_id: await roleOf('operator'),
      status: 'active',
      user_id: userId,
    }, SYSTEM)
  }

  async function customerSlugs() {
    const organizations = await database.repository('iam_organization').findMany({ ...SYSTEM,
      where: (fields, { eq }) => eq(fields.kind, 'customer'),
    })

    return organizations.map((organization) => organization.slug)
  }

  function admittedBy(
    organizationKind: 'customer' | 'platform',
    userId: PrefixedId<'usr'>,
  ) {
    return database.get(GetSignInScopeUseCase).execute({
      organization_kind: organizationKind,
      user_id: userId,
    }, SYSTEM)
  }

  databaseTest('founds the organization of an account that belongs nowhere, with the person as its owner and the account untouched', async () => {
    const ana = await account()
    const signedIn = await signIn()
    const organizationId = signedIn.organization_id
    const [membership] = await database.repository('iam_membership').findMany(SYSTEM)

    assert(organizationId, 'no organization was founded')
    expect(signedIn.user).toMatchObject({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Souza',
      user_id: ana.user_id,
    })
    expect(await customerSlugs()).toEqual([
      'ana-souza',
    ])
    expect(membership).toMatchObject({
      organization_id: organizationId,
      role_id: await roleOf(FOUNDER_ROLE_KEY),
      user_id: ana.user_id,
    })
    await expect(admittedBy('customer', ana.user_id)).resolves.toMatchObject({
      organization_id: organizationId,
    })
  })

  databaseTest('only signs in who already belongs to a customer', async () => {
    const ana = await account()
    const organizationId = await memberOf(ana.user_id)
    const signedIn = await signIn()

    expect(signedIn.organization_id).toBeUndefined()
    expect(await customerSlugs()).toEqual([
      'acme-viagens',
    ])
    await expect(admittedBy('customer', ana.user_id)).resolves.toMatchObject({
      organization_id: organizationId,
    })
  })

  databaseTest.for([
    'operator',
    'member of a suspended organization',
  ] as const)('refuses an %s with no other organization, and founds nothing', async (person) => {
    const ana = await account()

    if (person === 'operator') {
      await operate(ana.user_id)
    } else {
      await memberOf(ana.user_id, 'suspended')
    }

    const before = await customerSlugs()
    const signedIn = await signIn()

    expect(signedIn.organization_id).toBeUndefined()
    expect(await customerSlugs()).toEqual(before)
    await expect(admittedBy('customer', ana.user_id)).rejects.toThrow(
      AccessForbiddenException,
    )
  })

  databaseTest('founds nothing through the backoffice, which refuses the account', async () => {
    const ana = await account()
    const signedIn = await signIn('backoffice-transaction')

    expect(signedIn.organization_id).toBeUndefined()
    expect(await customerSlugs()).toEqual([])
    await expect(admittedBy('platform', ana.user_id)).rejects.toThrow(
      AccessForbiddenException,
    )
  })

  databaseTest(
    'founds one organization when the same sign-in arrives twice at once',
    {
      meta: {
        committed: true,
      },
    },
    async () => {
      await account()

      const changeLastSignIn = database.get(ChangeUserLastSignInUseCase)
      const listMembershipsByUserId = database.get(ListMembershipsByUserIdUseCase)
      const write = changeLastSignIn.execute.bind(changeLastSignIn)
      const read = listMembershipsByUserId.execute.bind(listMembershipsByUserId)
      let writes = 0
      let reads = 0
      let release: () => void = () => undefined
      const bothUnderway = new Promise<void>((resolve) => {
        release = resolve
      })
      // The first holds what it read until the second is underway — at the
      // write, or past it at its own read without one — so without the write
      // both find nothing and both found.
      const settle = () => {
        const underway = writes >= 2 || reads >= 2

        if (underway) {
          release()
        }
      }
      const writeSpy = vi
        .spyOn(changeLastSignIn, 'execute')
        .mockImplementation((...argumentsOfWrite) => {
          writes += 1
          settle()

          return write(...argumentsOfWrite)
        })
      const readSpy = vi
        .spyOn(listMembershipsByUserId, 'execute')
        .mockImplementation(async (...argumentsOfRead) => {
          const memberships = await read(...argumentsOfRead)

          reads += 1
          settle()
          await bothUnderway

          return memberships
        })
      const answers = await Promise.all([
        signIn(),
        signIn(),
      ])

      writeSpy.mockRestore()
      readSpy.mockRestore()

      expect(
        answers.filter((answer) => answer.organization_id !== undefined),
      ).toHaveLength(1)
      expect(await customerSlugs()).toEqual([
        'ana-souza',
      ])
    },
  )
})
// turystack:end
