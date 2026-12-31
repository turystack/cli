import { describe, expect, it } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  DEFAULT_TIME_ZONE,
  mockUser,
// turystack:if company && sign_up_email_code || company && sign_up_form && sign_up_phone_code
  mockUserContacts,
// turystack:end
// turystack:if sign_in_password
  SIGN_IN_FAILURE_LIMIT,
  SIGN_IN_LOCK_MINUTES,
// turystack:end
  User,
  userAvatarUploadSchema,
  userTimeZoneSchema,
} from '@/entities/user/index.js'
// turystack:if sign_in_social
import { mockUserSocialIdentity } from '@/entities/user-social-identity/index.js'
// turystack:end

const NOW = new Date('2026-09-07T09:41:00.000Z')

// turystack:if sign_in_password
const MINUTE = 60_000

// turystack:end
describe('User', () => {
  describe('photo', () => {
    const FOLDER =
      'users/usr_00UTbTGAj02vptbQdLyYx7M8/user-avatar/usr_00UTbTGAj02vptbQdLyYx7M8'

    it('changes with the profile, is taken away with null, and stays when nothing is said of it', () => {
      const user = mockUser()

      user.edit({
        avatar_url: `https://files.acme.test/${FOLDER}/ana.png`,
      })
      user.edit({
        name: 'Ana Rocha',
      })

      expect(user.avatar_url).toBe(`https://files.acme.test/${FOLDER}/ana.png`)

      user.edit({
        avatar_url: null,
      })

      expect(user.avatar_url).toBeNull()
    })

    it('is kept in the person’s own folder, whatever address serves it', () => {
      expect(
        mockUser({
          avatar_url: `http://127.0.0.1:4566/acme-storage/${FOLDER}/ana.png`,
        }).avatarKey(),
      ).toBe(`${FOLDER}/ana.png`)
      expect(mockUser().avatarKey()).toBeNull()
    })

    it.each([
      ['temp/usr_1/user-avatar/0193a2c5.png', true],
      ['temp/usr_1/document/0193a2c5.png', false],
      ['temp/usr_1/user-avatar/../ana.png', false],
      [`${FOLDER}/ana.png`, false],
      ['https://elsewhere.example.com/ana.png', false],
    ])('reads %s as an upload of a photo: %s', (key, accepted) => {
      expect(userAvatarUploadSchema.safeParse(key).success).toBe(accepted)
    })
  })

  describe('readers', () => {
// turystack:if sign_in_password
    it('has a password only when a hash is stored', () => {
      expect(mockUser().hasPassword()).toBe(false)
      expect(
        mockUser({
// turystack:if sign_in_password
          password_hash: 'salt:key',
// turystack:end
        }).hasPassword(),
      ).toBe(true)
    })

// turystack:end
    it('counts a contact as verified once it was proved', () => {
      const unverified = mockUser()
      const verified = mockUser({
// turystack:if email
        email_verified_at: NOW,
// turystack:end
// turystack:if phone
        phone_verified_at: NOW,
// turystack:end
      })

// turystack:if email
      expect(unverified.isEmailVerified()).toBe(false)
// turystack:end
// turystack:if phone
      expect(unverified.isPhoneVerified()).toBe(false)
// turystack:end
// turystack:if email
      expect(verified.isEmailVerified()).toBe(true)
// turystack:end
// turystack:if phone
      expect(verified.isPhoneVerified()).toBe(true)
// turystack:end
    })

// turystack:if sign_in_password
    it('is locked only while the lock lies ahead of now', () => {
      expect(mockUser().isSignInLocked(NOW)).toBe(false)
      expect(
        mockUser({
          sign_in_unlocks_at: new Date(NOW.getTime() + MINUTE),
        }).isSignInLocked(NOW),
      ).toBe(true)
      expect(
        mockUser({
          sign_in_unlocks_at: NOW,
        }).isSignInLocked(NOW),
      ).toBe(false)
    })

// turystack:end
    it('keeps only the columns of its schema out of a row that carries more', () => {
      const user = new User({
        ...mockUser(),
        memberships: [],
      } as unknown as ConstructorParameters<typeof User>[0])

      expect(user).not.toHaveProperty('memberships')
      expect(user.name).toBe('Ana Ribeiro')
    })
  })

// turystack:if sign_in_password
  describe('checkIfCanSignInWithPassword', () => {
    it('refuses as wrong credentials a person who has no password', () => {
      expect(() => mockUser().checkIfCanSignInWithPassword(NOW)).toThrow(
        iamExceptions.invalidCredentials,
      )
    })

    it('refuses a person whose sign-in is locked, the right password included, as wrong credentials', () => {
      const user = mockUser({
// turystack:if sign_in_password
        password_hash: 'salt:key',
// turystack:end
        sign_in_unlocks_at: new Date(NOW.getTime() + MINUTE),
      })

      expect(() => user.checkIfCanSignInWithPassword(NOW)).toThrow(
        iamExceptions.invalidCredentials,
      )
    })

    it('lets a person with a password and no lock try', () => {
      const user = mockUser({
// turystack:if sign_in_password
        password_hash: 'salt:key',
// turystack:end
      })

      expect(() => user.checkIfCanSignInWithPassword(NOW)).not.toThrow()
    })
  })

// turystack:end
// turystack:if sign_in_password
  describe('failedSignIn', () => {
    it('counts one more wrong password and holds no lock below the limit', () => {
      const user = mockUser({
        failed_sign_in_attempts: 2,
      })

      expect(user.failedSignIn(NOW)).toEqual({
        failed_sign_in_attempts: 3,
        sign_in_unlocks_at: null,
      })
    })

    it('locks a password sign-in for 15 minutes after 5 wrong passwords in a row, as the product decided', () => {
      expect(SIGN_IN_FAILURE_LIMIT).toBe(5)
      expect(SIGN_IN_LOCK_MINUTES).toBe(15)
    })

    it(`locks for ${SIGN_IN_LOCK_MINUTES} minutes at the ${SIGN_IN_FAILURE_LIMIT}th wrong password in a row`, () => {
      const user = mockUser({
        failed_sign_in_attempts: SIGN_IN_FAILURE_LIMIT - 1,
      })

      expect(user.failedSignIn(NOW)).toEqual({
        failed_sign_in_attempts: SIGN_IN_FAILURE_LIMIT,
        sign_in_unlocks_at: new Date(
          NOW.getTime() + SIGN_IN_LOCK_MINUTES * MINUTE,
        ),
      })
    })

    it('locks after five wrong passwords from a clean start', () => {
      let user = mockUser()

      for (let attempt = 1; attempt <= 5; attempt += 1) {
        user = mockUser(user.failedSignIn(NOW))
      }

      expect(user.failed_sign_in_attempts).toBe(5)
      expect(user.isSignInLocked(NOW)).toBe(true)
      expect(user.isSignInLocked(new Date(NOW.getTime() + 15 * MINUTE))).toBe(
        false,
      )
    })

    it('starts the count again after a lapsed lock, so one old failure never re-locks', () => {
      const user = mockUser({
        failed_sign_in_attempts: SIGN_IN_FAILURE_LIMIT,
        sign_in_unlocks_at: new Date(NOW.getTime() - MINUTE),
      })

      expect(user.failedSignIn(NOW)).toEqual({
        failed_sign_in_attempts: 1,
        sign_in_unlocks_at: null,
      })
    })
  })

// turystack:end
// turystack:if sign_in_password
  describe('verifyCredential', () => {
    it('accepts the password its hash was made from and refuses any other', async () => {
      const user = mockUser({
        password_hash: await User.hash('correct horse'),
      })

      await expect(user.verifyCredential('correct horse')).resolves.toBe(true)
      await expect(user.verifyCredential('wrong horse')).resolves.toBe(false)
    })

    it('refuses every password when none is stored', async () => {
      await expect(mockUser().verifyCredential('anything')).resolves.toBe(false)
    })
  })

// turystack:end
// turystack:if sign_in_password
  describe('checkIfCanChangePassword', () => {
    it('lets a person without a password set one without the current', async () => {
      await expect(
        mockUser().checkIfCanChangePassword(undefined),
      ).resolves.toBeUndefined()
    })

    it('asks a person with a password for the current one', async () => {
      const user = mockUser({
        password_hash: await User.hash('correct horse'),
      })

      await expect(user.checkIfCanChangePassword(undefined)).rejects.toThrow(
        iamExceptions.currentPasswordIncorrect,
      )
    })

    it('refuses a wrong current password', async () => {
      const user = mockUser({
        password_hash: await User.hash('correct horse'),
      })

      await expect(
        user.checkIfCanChangePassword('wrong horse'),
      ).rejects.toThrow(iamExceptions.currentPasswordIncorrect)
    })

    it('accepts the right current password', async () => {
      const user = mockUser({
        password_hash: await User.hash('correct horse'),
      })

      await expect(
        user.checkIfCanChangePassword('correct horse'),
      ).resolves.toBeUndefined()
    })
  })

// turystack:end
// turystack:if email_proof
  describe('checkIfCanChangeEmailTo', () => {
    it('lets another address through', () => {
      const user = mockUser({
        email: 'ana@acme.test',
      })

      expect(() => user.checkIfCanChangeEmailTo('ana.nova@acme.test')).not.toThrow()
    })

    it('refuses the address the person already holds, however it is written', () => {
      const user = mockUser({
        email: 'ana@acme.test',
// turystack:if contact_claim
        email_verified_at: new Date('2026-09-02T10:00:00.000Z'),
// turystack:end
      })

      expect(() => user.checkIfCanChangeEmailTo(' ANA@acme.test ')).toThrow(
        iamExceptions.emailUnchanged,
      )
    })
// turystack:if contact_claim

    it('lets the person prove the address the team typed', () => {
      const user = mockUser({
        email: 'ana@acme.test',
        email_verified_at: null,
      })

      expect(() => user.checkIfCanChangeEmailTo('ana@acme.test')).not.toThrow()
    })
// turystack:end
  })

  describe('emailChangeTo', () => {
    it('holds the new address normalized and verified from now', () => {
      const now = new Date('2026-09-07T09:45:00.000Z')

      expect(mockUser().emailChangeTo(' Ana.Nova@ACME.test', now)).toEqual({
        email: 'ana.nova@acme.test',
        email_verified_at: now,
      })
    })
  })

// turystack:end
// turystack:if phone_proof
  describe('checkIfCanChangePhoneTo', () => {
    it('lets another number through, and refuses the one the person already holds', () => {
      const user = mockUser({
        phone: '+5511998877665',
// turystack:if contact_claim
        phone_verified_at: NOW,
// turystack:end
      })

      expect(() => user.checkIfCanChangePhoneTo('+5511987654321')).not.toThrow()
      expect(() => user.checkIfCanChangePhoneTo('+5511998877665')).toThrow(
        iamExceptions.phoneUnchanged,
      )
    })
// turystack:if contact_claim

    it('lets the person prove the number the team typed', () => {
      const user = mockUser({
        phone: '+5511998877665',
        phone_verified_at: null,
      })

      expect(() => user.checkIfCanChangePhoneTo('+5511998877665')).not.toThrow()
    })
// turystack:end
  })

  describe('phoneChangeTo', () => {
    it('holds the new number verified from now', () => {
      expect(mockUser().phoneChangeTo('+5511987654321', NOW)).toEqual({
        phone: '+5511987654321',
        phone_verified_at: NOW,
      })
    })
  })

// turystack:end
// turystack:if sign_in_social
  describe('checkIfCanUnlinkSocialIdentity', () => {
    it('lets a provider go while another one stays', () => {
      expect(() => mockUser().checkIfCanUnlinkSocialIdentity(2)).not.toThrow()
    })

    it('refuses the last provider of an account with no other way in', () => {
      expect(() => mockUser().checkIfCanUnlinkSocialIdentity(1)).toThrow(
        iamExceptions.lastSignInMethod,
      )
    })
// turystack:if sign_in_password

    it('lets the last provider go once the account has a password', () => {
      const user = mockUser({
        password_hash: 'salt:key',
      })

      expect(() => user.checkIfCanUnlinkSocialIdentity(1)).not.toThrow()
    })
// turystack:end
// turystack:if email

    it('counts a proved e-mail as a way in only where a code sent to it signs in', () => {
      const user = mockUser({
        email_verified_at: NOW,
      })

// turystack:if sign_in_email_code
      expect(() => user.checkIfCanUnlinkSocialIdentity(1)).not.toThrow()
// turystack:else
      expect(() => user.checkIfCanUnlinkSocialIdentity(1)).toThrow(
        iamExceptions.lastSignInMethod,
      )
// turystack:end
    })
// turystack:end
// turystack:if phone

    it('counts a proved phone as a way in only where a code sent to it signs in', () => {
      const user = mockUser({
        phone_verified_at: NOW,
      })

// turystack:if sign_in_phone_code
      expect(() => user.checkIfCanUnlinkSocialIdentity(1)).not.toThrow()
// turystack:else
      expect(() => user.checkIfCanUnlinkSocialIdentity(1)).toThrow(
        iamExceptions.lastSignInMethod,
      )
// turystack:end
    })
// turystack:end
  })

  describe('describeSocialIdentities', () => {
    it('shows each provider with whether it may go, and never who the person is there', () => {
      const identity = mockUserSocialIdentity()

      expect(mockUser().describeSocialIdentities([
        identity,
      ])).toEqual([
        {
          can: {
            unlink: {
              allowed: false,
              reason: iamExceptions.lastSignInMethod.code,
            },
          },
          created_at: identity.created_at,
          provider: identity.provider,
          provider_email: identity.provider_email,
          user_social_identity_id: identity.user_social_identity_id,
        },
      ])
    })
  })

// turystack:end
  describe('describe', () => {
    it('shows the person with whether each contact was proved, and never a credential', () => {
      const user = mockUser({
// turystack:if email
        email_verified_at: NOW,
// turystack:end
// turystack:if sign_in_password
        password_hash: 'salt:key',
// turystack:end
      })

      expect(user.describe()).toEqual({
        created_at: new Date('2026-09-01T14:20:02.000Z'),
// turystack:if email
        email: 'ana@acme.test',
        email_verified: true,
// turystack:end
        last_signed_in_at: null,
        locale: 'en',
        name: 'Ana Ribeiro',
// turystack:if phone_required
        phone: '+5511998877665',
// turystack:end
// turystack:if phone && !phone_required
        phone: null,
// turystack:end
// turystack:if phone
        phone_verified: false,
// turystack:end
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
      })
    })
  })

// turystack:if company && sign_up_email_code || company && sign_up_form && sign_up_phone_code
  describe('provedBySignUp', () => {
    const proved = new Date('2026-09-02T10:00:00.000Z')
    const typed = mockUserContacts('ana@acme.test')
// turystack:if sign_in_password
    const clock = [NOW] as const
// turystack:else
    const clock = [] as const
// turystack:end
    const ana = mockUser({
      ...typed,
// turystack:if sign_up_email_code
      email_verified_at: proved,
// turystack:end
// turystack:if sign_up_phone_code
      phone_verified_at: proved,
// turystack:end
    })

    it('is the one account that holds a contact the codes proved', () => {
      expect(User.provedBySignUp([ana], typed, ...clock)).toBe(ana)
    })

    it('is nobody when no account, or more than one, holds what was typed', () => {
      expect(User.provedBySignUp([], typed, ...clock)).toBeUndefined()
      expect(User.provedBySignUp([ana, mockUser()], typed, ...clock)).toBeUndefined()
    })

    it('is nobody when the account never proved the contact', () => {
      const unproved = mockUser({
        ...typed,
// turystack:if sign_up_email_code
        email_verified_at: null,
// turystack:end
// turystack:if sign_up_phone_code
        phone_verified_at: null,
// turystack:end
      })

      expect(User.provedBySignUp([unproved], typed, ...clock)).toBeUndefined()
    })
// turystack:if sign_in_password

    it('is nobody while the sign-in of the account is locked', () => {
      const locked = mockUser({
        ...ana,
        sign_in_unlocks_at: new Date(NOW.getTime() + MINUTE),
      })

      expect(User.provedBySignUp([locked], typed, ...clock)).toBeUndefined()
    })
// turystack:end
  })

// turystack:end
  describe('static helpers', () => {
// turystack:if sign_in_password
    it('hashes a password into a salted pair that never holds the password', async () => {
      const hashed = await User.hash('correct horse')

      expect(hashed).toMatch(/^[0-9a-f]+:[0-9a-f]+$/u)
      expect(hashed).not.toContain('correct horse')
      expect(await User.hash('correct horse')).not.toBe(hashed)
    })

// turystack:end
    it('keeps the reported time zone, and falls back to the default', () => {
      expect(User.timeZoneOf('America/Sao_Paulo')).toBe('America/Sao_Paulo')
      expect(User.timeZoneOf(undefined)).toBe(DEFAULT_TIME_ZONE)
    })

    it.each([
      [
        'america/sao_paulo',
        'America/Sao_Paulo',
      ],
      [
        'ASIA/TOKYO',
        'Asia/Tokyo',
      ],
      [
        'utc',
        'UTC',
      ],
    ])('reads the zone typed as %s in its own spelling, %s', (typed, stored) => {
      expect(userTimeZoneSchema.parse(typed)).toBe(stored)
    })

    it.each([
      'Etc/Unknown',
      'Mars/Olympus_Mons',
      '+03:00',
    ])('refuses %s, a zone the server cannot read', (typed) => {
      expect(userTimeZoneSchema.safeParse(typed)).toMatchObject({
        error: {
          issues: [
            {
              params: {
                code: 'invalid_time_zone',
              },
            },
          ],
        },
        success: false,
      })
    })

    it('normalizes an email by trimming and lowering it', () => {
      expect(User.normalizeEmail('  Ana@ACME.test ')).toBe('ana@acme.test')
    })
// turystack:if phone_proof

    it('normalizes what the person types to say whose account it is', () => {
// turystack:if email_proof
      expect(User.normalizeIdentifier('  Ana@ACME.test ')).toBe('ana@acme.test')
// turystack:end
      expect(User.normalizeIdentifier(' +5511998877665 ')).toBe('+5511998877665')
    })
// turystack:end
  })
// turystack:if sign_in_social

  describe('socialAccountOf', () => {
    const vouched = {
      email: 'Ana.Ribeiro7@Acme.test',
      email_verified: true,
      id: '1047',
      name: 'Ana Ribeiro',
      provider: '__SOCIAL_PROVIDER__',
    } as const

// turystack:if email
    it('holds the address the provider vouches for, normalized, with the provider’s name', () => {
      expect(User.socialAccountOf(vouched)).toEqual({
        email: 'ana.ribeiro7@acme.test',
        name: 'Ana Ribeiro',
      })
    })

// turystack:else
    it('takes only the provider’s name', () => {
      expect(User.socialAccountOf(vouched)).toEqual({
        name: 'Ana Ribeiro',
      })
    })

// turystack:end
// turystack:if email_required
    it.each([
      {
        email: 'ana@acme.test',
        email_verified: false,
      },
      {
        email: null,
        email_verified: false,
      },
    ])('refuses an address the provider does not vouch for (%o)', (unproved) => {
      expect(() =>
        User.socialAccountOf({
          ...vouched,
          ...unproved,
        }),
      ).toThrow(iamExceptions.providerEmailUnverified)
    })

// turystack:end
// turystack:if email && !email_required
    it.each([
      {
        email: 'ana@acme.test',
        email_verified: false,
      },
      {
        email: null,
        email_verified: false,
      },
    ])('leaves out an address the provider does not vouch for (%o)', (unproved) => {
      expect(
        User.socialAccountOf({
          ...vouched,
          ...unproved,
        }),
      ).toEqual({
        email: null,
        name: 'Ana Ribeiro',
      })
    })

// turystack:end
// turystack:if email
    it('never names the person after their whole address when the provider sent no name', () => {
      expect(
        User.socialAccountOf({
          ...vouched,
          name: null,
        }).name,
      ).toBe('Ana Ribeiro')
      expect(
        User.socialAccountOf({
          ...vouched,
          email: '1047@acme.test',
          name: null,
        }).name,
      ).toBe('__SOCIAL_PROVIDER__')
    })
// turystack:else
    it('names the person after the provider when it sent no name', () => {
      expect(
        User.socialAccountOf({
          ...vouched,
          name: null,
        }).name,
      ).toBe('__SOCIAL_PROVIDER__')
    })
// turystack:end
  })
// turystack:end
})
