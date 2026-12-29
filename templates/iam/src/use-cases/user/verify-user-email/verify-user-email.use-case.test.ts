// turystack:file-if email_verification
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { fixedClock } from '@turystack/nestjs-context/testing'
import { fakeRepository } from '@turystack/nestjs-database/testing'

import {
  mockUser,
  UserEmailVerified,
} from '@/entities/user/index.js'
// turystack:if email_verification && sign_up_phone_code
import { iamExceptions } from '@/support/iam.exceptions.js'
// turystack:end
import { VerifyUserEmailUseCase } from '@/use-cases/user/verify-user-email/index.js'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const NOW = new Date('2026-09-07T09:41:00.000Z')

describe('VerifyUserEmailUseCase', () => {
  it('stamps the address as verified now', async () => {
    const verified = mockUser({
      email_verified_at: NOW,
    })
    const userRepository = fakeRepository<'iam_user'>({
// turystack:if email_verification && sign_up_phone_code
      exists: false,
      findByIdOrThrow: mockUser(),
// turystack:end
      updateById: verified,
    })

    const user = await new VerifyUserEmailUseCase(userRepository, fixedClock(NOW), publisherService).execute({
      user_id: verified.user_id,
    }, SYSTEM)

    expect(user).toBe(verified)
    expect(userRepository.updateById).toHaveBeenCalledWith(verified.user_id, {
      email_verified_at: NOW,
    }, SYSTEM)
    expect(publisherService.publish).toHaveBeenCalledWith(
      UserEmailVerified,
      expect.objectContaining({
        identifier: 'usr_00UTbTGAj02vptbQdLyYx7M8#2026-09-01T14:20:02.000Z',
      }),
    )
  })
})

describe('VerifyUserEmailUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      VerifyUserEmailUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let verifyUserEmail: VerifyUserEmailUseCase

  async function person(email: string, passwordHash: string | null = null) {
    return database.repository('iam_user').insert({
      ...mockUserContacts(email),
      password_hash: passwordHash,
      name: email.split('@')[0] ?? email,
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    verifyUserEmail = database.get(VerifyUserEmailUseCase)
  })

  databaseTest('stamps the address of that person as verified, and nobody else’s', async () => {
    const ana = await person('ana@acme.test')
    const bia = await person('bia@acme.test')

    await verifyUserEmail.execute({
      user_id: ana.user_id,
    }, SYSTEM)

    expect(
      (await database.repository('iam_user').findById(ana.user_id, SYSTEM))?.email_verified_at,
    ).toBeInstanceOf(Date)
    expect(
      (await database.repository('iam_user').findById(bia.user_id, SYSTEM))?.email_verified_at,
    ).toBeNull()
  })
// turystack:if email_verification && !sign_up_phone_code

  databaseTest('drops the password only when the proof did not come from it', async () => {
    const ana = await person('ana@acme.test', 'salt:key')
    const bia = await person('bia@acme.test', 'salt:key')

// turystack:if phone_proof
    await database.repository('iam_user').updateById(bia.user_id, {
      phone: '+5511998877665',
      phone_verified_at: NOW,
    }, SYSTEM)
// turystack:end
    await verifyUserEmail.execute({
      user_id: ana.user_id,
    }, SYSTEM)
    await verifyUserEmail.execute({
      drop_password: true,
      user_id: bia.user_id,
    }, SYSTEM)

    expect(
      (await database.repository('iam_user').findById(ana.user_id, SYSTEM))?.password_hash,
    ).toBe('salt:key')
    expect(await database.repository('iam_user').findById(bia.user_id, SYSTEM)).toMatchObject({
      email_verified_at: expect.any(Date),
      failed_sign_in_attempts: 0,
      password_changed_at: expect.any(Date),
      password_hash: null,
// turystack:if phone_proof
      phone: null,
// turystack:end
    })
  })
// turystack:end
// turystack:if email_verification && sign_up_phone_code

  databaseTest('refuses an address another person proved first', async () => {
    const ana = await person('ana@acme.test')
    const bia = await database.repository('iam_user').insert({
      ...mockUserContacts('bia@acme.test'),
      email: 'ana@acme.test',
      name: 'Bia Souza',
    }, SYSTEM)

    await verifyUserEmail.execute({
      user_id: bia.user_id,
    }, SYSTEM)

    await expect(
      verifyUserEmail.execute({
        user_id: ana.user_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.emailTaken)
  })
// turystack:end
})
