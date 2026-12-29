// turystack:file-if workspaces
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
  IamMembershipReader,
  IamOrganizationReader,
  IamOtpReader,
  IamRoleReader,
  IamSessionReader,
  IamUserReader,
// turystack:if sign_in_social
  IamUserSocialIdentityReader,
// turystack:end
  IamWorkspaceReader,
} from '@/database.readers.js'
import { iamTables } from '@/database.tables.js'
import { mockInvitedContact } from '@/entities/invitation/index.js'
import { mockUserContacts } from '@/entities/user/index.js'

const LATER = new Date('2100-01-01T00:00:00.000Z')

const SYSTEM = {
  reader: systemReader(),
}

type Scene = Awaited<ReturnType<typeof sceneOf>>

// Two organizations that share nothing: Ana works at Acme, Bia at Globex.
async function sceneOf(database: DatabaseCase) {
  const [acme, globex] = await database.repository('iam_organization').insertMany(
    [
      {
        kind: 'customer',
        name: 'Acme',
        slug: 'acme-readers',
        workspace_mode: 'multi',
      },
      {
        kind: 'customer',
        name: 'Globex',
        slug: 'globex-readers',
        workspace_mode: 'multi',
      },
    ],
    SYSTEM,
  )
  const [ana, bia] = await database.repository('iam_user').insertMany(
    [
      {
        ...mockUserContacts('ana@acme.test'),
        name: 'Ana Ribeiro',
      },
      {
        ...mockUserContacts('bia@globex.test'),
        name: 'Bia Souza',
      },
    ],
    SYSTEM,
  )

  assert(acme && globex && ana && bia, 'the scene has two of each')

  const roles = database.repository('iam_role')
  const shipped = await roles.insert(
    {
      key: 'readers-shipped',
      kind: 'environment',
      name: 'Shipped',
      organization_id: null,
    },
    SYSTEM,
  )
  const acmeRole = await roles.insert(
    {
      key: 'readers-acme',
      kind: 'environment',
      name: 'Acme only',
      organization_id: acme.organization_id,
    },
    SYSTEM,
  )
  const globexRole = await roles.insert(
    {
      key: 'readers-globex',
      kind: 'environment',
      name: 'Globex only',
      organization_id: globex.organization_id,
    },
    SYSTEM,
  )

  const [acmeWorkspace, globexWorkspace] = await database
    .repository('iam_workspace')
    .insertMany(
      [
        {
          is_default: true,
          name: 'Acme',
          organization_id: acme.organization_id,
          slug: 'default',
        },
        {
          is_default: true,
          name: 'Globex',
          organization_id: globex.organization_id,
          slug: 'default',
        },
      ],
      SYSTEM,
    )
  const [anaAtAcme, biaAtGlobex] = await database
    .repository('iam_membership')
    .insertMany(
      [
        {
          organization_id: acme.organization_id,
          role_id: acmeRole.role_id,
          user_id: ana.user_id,
        },
        {
          organization_id: globex.organization_id,
          role_id: globexRole.role_id,
          user_id: bia.user_id,
        },
      ],
      SYSTEM,
    )
  const [acmeInvitation, globexInvitation] = await database
    .repository('iam_invitation')
    .insertMany(
      [
        {
          ...mockInvitedContact('ana@acme.test'),
          expires_at: LATER,
          organization_id: acme.organization_id,
          role_id: acmeRole.role_id,
          status: 'accepted',
          token_hash: 'readers-acme',
          user_id: ana.user_id,
        },
        {
          ...mockInvitedContact('carla@globex.test'),
          expires_at: LATER,
          organization_id: globex.organization_id,
          role_id: globexRole.role_id,
          status: 'pending',
          token_hash: 'readers-globex',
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
          client: 'console',
          expires_at: LATER,
          method: '__SESSION_METHOD__',
          organization_id: acme.organization_id,
          refresh_token_hash: 'readers-ana',
          user_id: ana.user_id,
        },
        {
          client: 'console',
          expires_at: LATER,
          method: '__SESSION_METHOD__',
          organization_id: globex.organization_id,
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
        target: 'carla@globex.test',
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
    acmeWorkspace &&
      globexWorkspace &&
      anaAtAcme &&
      biaAtGlobex &&
      acmeInvitation &&
      globexInvitation &&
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
    acmeTeam: {
      kind: 'team',
      organization_id: acme.organization_id,
    },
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
    acme,
    acmeInvitation,
    acmeRole,
    acmeWorkspace,
    ana,
    anaAtAcme,
    anaCode,
// turystack:if sign_in_social
    anaIdentity,
// turystack:end
    anaSession,
    bia,
    biaAtGlobex,
// turystack:if sign_in_social
    biaIdentity,
// turystack:end
    biaSession,
    globex,
    globexInvitation,
    globexRole,
    globexWorkspace,
    readers,
    shipped,
    strangersCode,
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

  databaseTest('organization: the team sees only the one it acts for; everyone else, every one', async () => {
    const organizations = database.repository('iam_organization')
    const both = [
      scene.acme.organization_id,
      scene.globex.organization_id,
    ].sort()

    async function seenBy(reader: IamOrganizationReader) {
      const rows = await organizations.findMany({
        reader,
        where: (fields, { inArray }) => inArray(fields.organization_id, both),
      })

      return rows.map((row) => row.organization_id).sort()
    }

    expect(await seenBy(scene.readers.acmeTeam)).toEqual([
      scene.acme.organization_id,
    ])
    expect(await seenBy(scene.readers.ana)).toEqual(both)
    expect(await seenBy(scene.readers.operator)).toEqual(both)
    expect(await seenBy(scene.readers.system)).toEqual(both)
    expect(
      await organizations.findById(scene.globex.organization_id, {
        reader: scene.readers.acmeTeam,
      }),
    ).toBeUndefined()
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

    expect(await seenBy(scene.readers.acmeTeam)).toEqual(both)
    expect(await seenBy(scene.readers.ana)).toEqual(both)
    expect(await seenBy(scene.readers.operator)).toEqual(both)
    expect(await seenBy(scene.readers.system)).toEqual(both)
    expect(await seenBy(scene.readers.public)).toEqual(both)
  })

  databaseTest('membership: the team sees its organization’s; a person, their own', async () => {
    const memberships = database.repository('iam_membership')
    const both = [
      scene.anaAtAcme.membership_id,
      scene.biaAtGlobex.membership_id,
    ].sort()

    async function seenBy(reader: IamMembershipReader) {
      const rows = await memberships.findMany({
        reader,
        where: (fields, { inArray }) => inArray(fields.membership_id, both),
      })

      return rows.map((row) => row.membership_id).sort()
    }

    expect(await seenBy(scene.readers.acmeTeam)).toEqual([
      scene.anaAtAcme.membership_id,
    ])
    expect(await seenBy(scene.readers.ana)).toEqual([
      scene.anaAtAcme.membership_id,
    ])
    expect(await seenBy(scene.readers.operator)).toEqual(both)
    expect(await seenBy(scene.readers.system)).toEqual(both)
    expect(
      await memberships.findById(scene.biaAtGlobex.membership_id, {
        reader: scene.readers.acmeTeam,
      }),
    ).toBeUndefined()
  })

  databaseTest('invitation: the team sees its organization’s; a person, the ones they accepted', async () => {
    const invitations = database.repository('iam_invitation')
    const both = [
      scene.acmeInvitation.invitation_id,
      scene.globexInvitation.invitation_id,
    ].sort()

    async function seenBy(reader: IamInvitationReader) {
      const rows = await invitations.findMany({
        reader,
        where: (fields, { inArray }) => inArray(fields.invitation_id, both),
      })

      return rows.map((row) => row.invitation_id).sort()
    }

    expect(await seenBy(scene.readers.acmeTeam)).toEqual([
      scene.acmeInvitation.invitation_id,
    ])
    expect(await seenBy(scene.readers.ana)).toEqual([
      scene.acmeInvitation.invitation_id,
    ])
    expect(await seenBy(scene.readers.operator)).toEqual(both)
    expect(await seenBy(scene.readers.system)).toEqual(both)
    expect(
      await invitations.findById(scene.globexInvitation.invitation_id, {
        reader: scene.readers.acmeTeam,
      }),
    ).toBeUndefined()
  })

  databaseTest('role: the team and a person see their organization’s', async () => {
    const roles = database.repository('iam_role')
    const both = [
      scene.acmeRole.role_id,
      scene.globexRole.role_id,
    ].sort()

    async function seenBy(reader: IamRoleReader) {
      const rows = await roles.findMany({
        reader,
        where: (fields, { inArray }) => inArray(fields.role_id, both),
      })

      return rows.map((row) => row.role_id).sort()
    }

    expect(await seenBy(scene.readers.acmeTeam)).toEqual([
      scene.acmeRole.role_id,
    ])
    expect(await seenBy(scene.readers.ana)).toEqual([
      scene.acmeRole.role_id,
    ])
    expect(await seenBy(scene.readers.operator)).toEqual(both)
    expect(await seenBy(scene.readers.system)).toEqual(both)
    expect(
      await roles.findById(scene.globexRole.role_id, {
        reader: scene.readers.acmeTeam,
      }),
    ).toBeUndefined()
  })

  databaseTest('role: a person sees an organization’s while the membership lives, the organization removed or not', async () => {
    const seen = () =>
      database.repository('iam_role').findById(scene.acmeRole.role_id, {
        reader: scene.readers.ana,
      })

    await database
      .repository('iam_organization')
      .softDeleteById(scene.acme.organization_id, SYSTEM)
    expect(await seen()).toBeDefined()

    await database.repository('iam_membership').softDeleteMany({
      ...SYSTEM,
      where: (fields, { eq }) => eq(fields.role_id, scene.acmeRole.role_id),
    })
    expect(await seen()).toBeUndefined()
  })

  databaseTest('session: the team sees the ones acting for its organization; a person, their own', async () => {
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

    expect(await seenBy(scene.readers.acmeTeam)).toEqual([
      scene.anaSession.session_id,
    ])
    expect(await seenBy(scene.readers.ana)).toEqual([
      scene.anaSession.session_id,
    ])
    expect(await seenBy(scene.readers.operator)).toEqual(both)
    expect(await seenBy(scene.readers.system)).toEqual(both)
    expect(
      await sessions.findById(scene.biaSession.session_id, {
        reader: scene.readers.acmeTeam,
      }),
    ).toBeUndefined()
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

  databaseTest('workspace: the team sees its organization’s; everyone else, every one', async () => {
    const workspaces = database.repository('iam_workspace')
    const both = [
      scene.acmeWorkspace.workspace_id,
      scene.globexWorkspace.workspace_id,
    ].sort()

    async function seenBy(reader: IamWorkspaceReader) {
      const rows = await workspaces.findMany({
        reader,
        where: (fields, { inArray }) => inArray(fields.workspace_id, both),
      })

      return rows.map((row) => row.workspace_id).sort()
    }

    expect(await seenBy(scene.readers.acmeTeam)).toEqual([
      scene.acmeWorkspace.workspace_id,
    ])
    expect(await seenBy(scene.readers.ana)).toEqual(both)
    expect(await seenBy(scene.readers.operator)).toEqual(both)
    expect(await seenBy(scene.readers.system)).toEqual(both)
    expect(
      await workspaces.findById(scene.globexWorkspace.workspace_id, {
        reader: scene.readers.acmeTeam,
      }),
    ).toBeUndefined()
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
  databaseTest('role: the ones the product ships are for everyone signed in', async () => {
    for (const reader of [
      scene.readers.acmeTeam,
      scene.readers.ana,
      scene.readers.operator,
    ]) {
      const found = await database
        .repository('iam_role')
        .findById(scene.shipped.role_id, {
          reader,
        })

      expect(found?.key).toBe('readers-shipped')
    }
  })

  databaseTest('refuses the public on a table that declares no such reader, instead of answering nothing', async () => {
    const memberships = database.repository('iam_membership')

    await expect(
      memberships.findMany({
        reader: scene.readers.public as unknown as IamMembershipReader,
      }),
    ).rejects.toThrow()
  })
})
