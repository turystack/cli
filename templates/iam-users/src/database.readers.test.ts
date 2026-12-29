import { assert, describe, expect } from 'vitest'

import {
  ContextModule,
  type Reader,
  systemReader,
} from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import type {
  IamInvitationReader,
  IamOtpReader,
  IamRoleReader,
  IamSessionReader,
  IamUserReader,
  IamUserRoleReader,
// turystack:if sign_in_social
  IamUserSocialIdentityReader,
// turystack:end
} from '@/database.readers.js'
import { iamTables } from '@/database.tables.js'
import { mockInvitedContact } from '@/entities/invitation/index.js'
import { mockUserContacts } from '@/entities/user/index.js'

const LATER = new Date('2100-01-01T00:00:00.000Z')

const SYSTEM = {
  reader: systemReader(),
}

type Scene = Awaited<ReturnType<typeof sceneOf>>

// Two people who share nothing: Ana, a customer, and Bia, of the team.
async function sceneOf(database: DatabaseCase) {
  const [ana, bia] = await database.repository('iam_user').insertMany(
    [
      {
        ...mockUserContacts('ana@acme.test'),
        name: 'Ana Ribeiro',
      },
      {
        ...mockUserContacts('bia@acme.test'),
        name: 'Bia Souza',
      },
    ],
    SYSTEM,
  )

  assert(ana && bia, 'the scene has two of each')

  const [customerRole, teamRole] = await database.repository('iam_role').insertMany(
    [
      {
        audience: 'customer',
        key: 'readers-customer',
        name: 'Customer',
      },
      {
        audience: 'platform',
        key: 'readers-team',
        name: 'Team',
      },
    ],
    SYSTEM,
  )

  assert(customerRole && teamRole, 'the scene has two of each')

  const [anaRole, biaRole] = await database.repository('iam_user_role').insertMany(
    [
      {
        audience: 'customer',
        role_id: customerRole.role_id,
        user_id: ana.user_id,
      },
      {
        audience: 'platform',
        role_id: teamRole.role_id,
        user_id: bia.user_id,
      },
    ],
    SYSTEM,
  )
  const [anaInvitation, openInvitation] = await database
    .repository('iam_invitation')
    .insertMany(
      [
        {
          ...mockInvitedContact('ana@acme.test'),
          expires_at: LATER,
          role_id: teamRole.role_id,
          status: 'accepted',
          token_hash: 'readers-ana',
          user_id: ana.user_id,
        },
        {
          ...mockInvitedContact('carla@acme.test'),
          expires_at: LATER,
          role_id: teamRole.role_id,
          status: 'pending',
          token_hash: 'readers-carla',
          user_id: null,
        },
      ],
      SYSTEM,
    )
  const [anaSession, biaSession] = await database
    .repository('iam_session')
    .insertMany(
      [
        {
          client: 'customer',
          expires_at: LATER,
          method: '__SESSION_METHOD__',
          refresh_token_hash: 'readers-ana',
          user_id: ana.user_id,
        },
        {
          client: 'customer',
          expires_at: LATER,
          method: '__SESSION_METHOD__',
          refresh_token_hash: 'readers-bia',
          user_id: bia.user_id,
        },
      ],
      SYSTEM,
    )
  const [anaCode, strangersCode] = await database.repository('iam_otp').insertMany(
    [
      {
        attempts: 0,
// turystack:if email_proof
        channel: 'email',
// turystack:else
        channel: 'whatsapp',
// turystack:end
        code_hash: 'readers-ana',
        expires_at: LATER,
// turystack:if email_proof
        purpose: 'email_change',
// turystack:else
        purpose: 'phone_change',
// turystack:end
        target: 'ana.new@acme.test',
        user_id: ana.user_id,
      },
      {
        attempts: 0,
// turystack:if email_proof
        channel: 'email',
// turystack:else
        channel: 'whatsapp',
// turystack:end
        code_hash: 'readers-strangers',
        expires_at: LATER,
        purpose: '__OTP_PURPOSE__',
        target: 'carla@acme.test',
        user_id: null,
      },
    ],
    SYSTEM,
  )
// turystack:if sign_in_social
  const [anaIdentity, biaIdentity] = await database
    .repository('iam_user_social_identity')
    .insertMany(
      [
        {
          provider: '__SOCIAL_PROVIDER__',
          provider_user_id: 'readers-ana',
          user_id: ana.user_id,
        },
        {
          provider: '__SOCIAL_PROVIDER__',
          provider_user_id: 'readers-bia',
          user_id: bia.user_id,
        },
      ],
      SYSTEM,
    )
// turystack:end

  assert(
    anaRole &&
      biaRole &&
      anaInvitation &&
      openInvitation &&
      anaSession &&
      biaSession &&
      anaCode &&
// turystack:if sign_in_social
      strangersCode &&
      anaIdentity &&
      biaIdentity,
// turystack:else
      strangersCode,
// turystack:end
    'the scene has two of each',
  )

  const readers = {
    ana: {
      kind: 'person',
      user_id: ana.user_id,
    },
    operator: {
      kind: 'operator',
    },
    public: {
      kind: 'public',
    },
    system: systemReader(),
  } satisfies Record<string, Reader>

  return {
    ana,
    anaCode,
// turystack:if sign_in_social
    anaIdentity,
// turystack:end
    anaInvitation,
    anaRole,
    anaSession,
    bia,
// turystack:if sign_in_social
    biaIdentity,
// turystack:end
    biaRole,
    biaSession,
    customerRole,
    openInvitation,
    readers,
    strangersCode,
    teamRole,
  }
}

describe('the readers of the iam tables, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let scene: Scene

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    scene = await sceneOf(database)
  })

  databaseTest('user: every reader sees the row, the public included', async () => {
    const users = database.repository('iam_user')
    const both = [
      scene.ana.user_id,
      scene.bia.user_id,
    ].sort()

    async function seenBy(reader: IamUserReader) {
      const rows = await users.findMany({
        reader,
        where: (fields, { inArray }) => inArray(fields.user_id, both),
      })

      return rows.map((row) => row.user_id).sort()
    }

    expect(await seenBy(scene.readers.ana)).toEqual(both)
    expect(await seenBy(scene.readers.operator)).toEqual(both)
    expect(await seenBy(scene.readers.system)).toEqual(both)
    expect(await seenBy(scene.readers.public)).toEqual(both)
  })

  databaseTest('user role: a person sees their own; the team, everyone’s', async () => {
    const userRoles = database.repository('iam_user_role')
    const both = [
      scene.anaRole.user_role_id,
      scene.biaRole.user_role_id,
    ].sort()

    async function seenBy(reader: IamUserRoleReader) {
      const rows = await userRoles.findMany({
        reader,
        where: (fields, { inArray }) => inArray(fields.user_role_id, both),
      })

      return rows.map((row) => row.user_role_id).sort()
    }

    expect(await seenBy(scene.readers.ana)).toEqual([
      scene.anaRole.user_role_id,
    ])
    expect(await seenBy(scene.readers.operator)).toEqual(both)
    expect(await seenBy(scene.readers.system)).toEqual(both)
  })

  databaseTest('invitation: a person sees the ones they accepted; the team, every one', async () => {
    const invitations = database.repository('iam_invitation')
    const both = [
      scene.anaInvitation.invitation_id,
      scene.openInvitation.invitation_id,
    ].sort()

    async function seenBy(reader: IamInvitationReader) {
      const rows = await invitations.findMany({
        reader,
        where: (fields, { inArray }) => inArray(fields.invitation_id, both),
      })

      return rows.map((row) => row.invitation_id).sort()
    }

    expect(await seenBy(scene.readers.ana)).toEqual([
      scene.anaInvitation.invitation_id,
    ])
    expect(await seenBy(scene.readers.operator)).toEqual(both)
    expect(await seenBy(scene.readers.system)).toEqual(both)
  })

  databaseTest('role: a person sees the ones they hold; the team, every one', async () => {
    const roles = database.repository('iam_role')
    const both = [
      scene.customerRole.role_id,
      scene.teamRole.role_id,
    ].sort()

    async function seenBy(reader: IamRoleReader) {
      const rows = await roles.findMany({
        reader,
        where: (fields, { inArray }) => inArray(fields.role_id, both),
      })

      return rows.map((row) => row.role_id).sort()
    }

    expect(await seenBy(scene.readers.ana)).toEqual([
      scene.customerRole.role_id,
    ])
    expect(await seenBy(scene.readers.operator)).toEqual(both)
    expect(await seenBy(scene.readers.system)).toEqual(both)
  })

  databaseTest('session: a person sees their own; the team, everyone’s', async () => {
    const sessions = database.repository('iam_session')
    const both = [
      scene.anaSession.session_id,
      scene.biaSession.session_id,
    ].sort()

    async function seenBy(reader: IamSessionReader) {
      const rows = await sessions.findMany({
        reader,
        where: (fields, { inArray }) => inArray(fields.session_id, both),
      })

      return rows.map((row) => row.session_id).sort()
    }

    expect(await seenBy(scene.readers.ana)).toEqual([
      scene.anaSession.session_id,
    ])
    expect(await seenBy(scene.readers.operator)).toEqual(both)
    expect(await seenBy(scene.readers.system)).toEqual(both)
  })

  databaseTest('otp: a person sees their own; only the system sees the code of who has no session', async () => {
    const codes = database.repository('iam_otp')
    const both = [
      scene.anaCode.otp_id,
      scene.strangersCode.otp_id,
    ].sort()

    async function seenBy(reader: IamOtpReader) {
      const rows = await codes.findMany({
        reader,
        where: (fields, { inArray }) => inArray(fields.otp_id, both),
      })

      return rows.map((row) => row.otp_id).sort()
    }

    expect(await seenBy(scene.readers.ana)).toEqual([
      scene.anaCode.otp_id,
    ])
    expect(await seenBy(scene.readers.system)).toEqual(both)
  })

// turystack:if sign_in_social
  databaseTest('social identity: a person sees only their own', async () => {
    const identities = database.repository('iam_user_social_identity')
    const both = [
      scene.anaIdentity.user_social_identity_id,
      scene.biaIdentity.user_social_identity_id,
    ].sort()

    async function seenBy(reader: IamUserSocialIdentityReader) {
      const rows = await identities.findMany({
        reader,
        where: (fields, { inArray }) => inArray(fields.user_social_identity_id, both),
      })

      return rows.map((row) => row.user_social_identity_id).sort()
    }

    expect(await seenBy(scene.readers.ana)).toEqual([
      scene.anaIdentity.user_social_identity_id,
    ])
    expect(await seenBy(scene.readers.operator)).toEqual(both)
    expect(await seenBy(scene.readers.system)).toEqual(both)
  })

// turystack:end
  databaseTest('refuses the public on a table that declares no such reader, instead of answering nothing', async () => {
    const userRoles = database.repository('iam_user_role')

    await expect(
      userRoles.findMany({
        reader: scene.readers.public as unknown as IamUserRoleReader,
      }),
    ).rejects.toThrow()
  })
})
