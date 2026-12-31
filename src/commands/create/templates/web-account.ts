import type { GeneratedFiles } from '../../../workspace/fs.js'
import type { SupportedLocale } from '../../../workspace/locales.js'
import type { Features } from '../questions/features.js'
import { resolveTree } from './conditions.js'
import { sessionMethodsOf } from './social-providers.js'
import { hasCompany } from './web-screens.js'

// turystack-proof:pattern-data — this file emits an app's account feature as source text.

/**
 * The person's own account, as a product app reads and writes it.
 *
 * The pieces are `packages/web-ui`'s, and they ask the API nothing: each
 * takes its data as props and hands each write back as an event that
 * returns a promise. This feature is the other half, the app's own — its
 * SDK hooks, its cache, its session — written once per audience from its
 * SDK's names, so `tsc` checks every call against the contract it was
 * generated from. The account lives in the shell: the menu opens the
 * person's settings in a modal over the page they were on (`UserAccount` of
 * `packages/web-ui`, wired in the app's layout), the profile, and where the
 * audience has them the security and the sessions — there is no profile
 * page.
 *
 * What it writes is the product's own code: no doc comment, at most a
 * one-line `//` why (roadmap 31, item 11).
 */
export type AccountFeatureContext = {
  /** The API audience the app consumes. */
  audience: string
  baseLocale: SupportedLocale
  features: Features
  /** More than one language: the switch in the header saves to the profile. */
  multilingual: boolean
  /** The npm scope this repository's own packages live under. */
  scope: string
  /**
   * The audience's contract carries the person's own security — contact
   * verification, sessions, the password where there is one — so the settings show it.
   */
  secured: boolean
}

type Names = {
  audience: string
  /** A refusal of the profile read a project like this one answers. */
  denial: string
  /** A permission of this project, for the specs that ask for one. */
  permission: string
  scope: string
  /** How a session of the specs was opened. */
  sessionMethod: string
}

function namesOf(context: AccountFeatureContext): Names {
  const company = hasCompany(context.features)

  return {
    audience: context.audience,
    denial: company
      ? "'iam.membership_suspended', 'Membership suspended'"
      : "'iam.out_of_scope', 'Out of scope'",
    permission: company ? 'console:member.read' : 'backoffice:member.read',
    scope: context.scope,
    sessionMethod: sessionMethodsOf(context.features)[0],
  }
}

/**
 * The types this audience's SDK generated, registered with the package once
 * (`Register`): every piece then takes and hands back these, and a profile
 * missing a field a piece reads fails this app's `tsc`.
 */
function renderRegister({ scope }: Names, secured: boolean): string {
  return `import type { Profile } from '@/~sdk/types/profile'
${secured ? "import type { Session } from '@/~sdk/types/session'\n" : ''}
declare module '${scope}/web-ui' {
  interface Register {
    profile: Profile${secured ? '\n    session: Session' : ''}
  }
}
`
}

/** The person's photo, signed by the audience's API and sent straight to the storage. */
function renderAvatarUpload({ scope }: Names): string {
  return `import { useMemo } from 'react'

import type { UserAvatarUpload } from '${scope}/web-ui'

import {
  type SignUploadUrlBody,
  signUploadUrl,
  useSignUploadUrl,
} from '@/~sdk/storage/sign-upload-url'
import { transferToStorage } from '@/support/storage-transfer/storage-transfer.client'

const { contentTypes, maxSize } = signUploadUrl.limits.user_avatar

export function useUserAvatarUpload(): UserAvatarUpload {
  const { mutateAsync: sign } = useSignUploadUrl()

  return useMemo(
    () => ({
      accept: [
        ...contentTypes,
      ],
      maxSize,
      send: async (file, { onProgress, signal }) => {
        const { key, upload } = await sign({
          body: {
            content_type: file.type,
            context: 'user_avatar',
            file_name: file.name,
            size_bytes: file.size,
          } as SignUploadUrlBody,
        })

        await transferToStorage({
          file,
          onProgress,
          signal,
          upload,
        })

        return key
      },
    }),
    [
      sign,
    ],
  )
}
`
}

function renderAvatarUploadTest({ scope }: Names): string {
  return `import { describe, expect, it, vi } from 'vitest'

import { renderHookWithProviders } from '@turystack/react-testing'

import { useUserAvatarUpload } from './use-user-avatar-upload'
import { signUploadUrl } from '@/~sdk/storage/sign-upload-url'
import { answerWith } from '${scope}/web-ui/testing'

const sign = vi.fn()
const transfer = vi.hoisted(() => vi.fn())

answerWith(signUploadUrl, sign)

vi.mock('@/support/storage-transfer/storage-transfer.client', () => ({
  transferToStorage: transfer,
}))

const SIGNED = {
  expires_in: 300,
  key: 'temp/usr_1/user-avatar/ana.png',
  upload: {
    fields: {
      policy: 'signed',
    },
    url: 'https://storage.test',
  },
  visibility: 'public',
}
const PHOTO = new File(
  [
    'photo',
  ],
  'ana.png',
  {
    type: 'image/png',
  },
)

function send() {
  const { result } = renderHookWithProviders(() => useUserAvatarUpload())
  const options = {
    onProgress: vi.fn(),
    signal: new AbortController().signal,
  }

  return {
    options,
    sending: result.current.send(PHOTO, options),
    upload: result.current,
  }
}

describe('useUserAvatarUpload', () => {
  it('takes what the contract signs, and answers the key of the photo sent', async () => {
    sign.mockResolvedValue(SIGNED)
    transfer.mockResolvedValue(undefined)

    const { options, sending, upload } = send()

    expect(upload.accept).toContain('image/png')
    expect(upload.maxSize).toBe(5 * 1024 * 1024)
    expect(await sending).toBe(SIGNED.key)
    expect(sign).toHaveBeenCalledWith({
      body: {
        content_type: 'image/png',
        context: 'user_avatar',
        file_name: 'ana.png',
        size_bytes: PHOTO.size,
      },
    })
    expect(transfer).toHaveBeenCalledWith({
      ...options,
      file: PHOTO,
      upload: SIGNED.upload,
    })
  })

  it('answers no key for a photo the storage did not take', async () => {
    sign.mockResolvedValue(SIGNED)
    transfer.mockRejectedValue(new Error('cut'))

    await expect(send().sending).rejects.toThrow('cut')
  })
})
`
}

/** What sends the bytes of a file: any screen of the app that takes one uses it. */
function renderStorageTransfer(): string {
  return `import type { SignUploadUrlData } from '@/~sdk/storage/sign-upload-url'

export type StorageTransfer = {
  file: File
  onProgress: (percentage: number) => void
  signal: AbortSignal
  upload: SignUploadUrlData['upload']
}

// The storage's own client: the destination is not the API, and the session's cookie never goes with it.
export async function transferToStorage({
  file,
  onProgress,
  signal,
  upload,
}: StorageTransfer): Promise<void> {
  const body = new FormData()

  for (const [name, value] of Object.entries(upload.fields)) {
    body.append(name, value)
  }

  // The storage reads nothing past the file.
  body.append('file', file)

  // Loaded with the first file: no other screen waits for it.
  const { default: axios } = await import('axios')

  try {
    await axios.post(upload.url, body, {
      onUploadProgress: ({ progress }) => {
        onProgress(Math.round((progress ?? 0) * 100))
      },
      signal,
      withCredentials: false,
    })
  } catch (error) {
    // A refusal of the storage is not one of the API: it has no code to word.
    throw new Error('The storage did not take the file', {
      cause: error,
    })
  }
}
`
}

function renderStorageTransferTest(): string {
  return `import axios from 'axios'
import { describe, expect, it, vi } from 'vitest'

import { transferToStorage } from './storage-transfer.client'
import type { SignUploadUrlData } from '@/~sdk/storage/sign-upload-url'

const FILE = new File(
  [
    'photo',
  ],
  'ana.png',
  {
    type: 'image/png',
  },
)

const UPLOAD: SignUploadUrlData['upload'] = {
  fields: {
    key: 'temp/usr_1/user-avatar/ana.png',
    policy: 'signed',
  },
  url: 'https://storage.test',
}

function transfer(onProgress = vi.fn()) {
  return transferToStorage({
    file: FILE,
    onProgress,
    signal: new AbortController().signal,
    upload: UPLOAD,
  })
}

describe('transferToStorage', () => {
  it('posts the signed fields before the file, without the session, and says how far it is', async () => {
    const post = vi.spyOn(axios, 'post').mockResolvedValue({})
    const onProgress = vi.fn()

    await transfer(onProgress)

    const [url, body, options] = post.mock.calls[0] ?? []

    expect(url).toBe('https://storage.test')
    expect([
      ...(body as FormData).keys(),
    ]).toEqual([
      'key',
      'policy',
      'file',
    ])
    expect(options?.withCredentials).toBe(false)

    options?.onUploadProgress?.({
      bytes: 1,
      lengthComputable: true,
      loaded: 1,
      progress: 0.426,
    })

    expect(onProgress).toHaveBeenCalledWith(43)
  })

  it('fails with no code when the storage refuses the file', async () => {
    vi.spyOn(axios, 'post').mockRejectedValue(new Error('403'))

    await expect(transfer()).rejects.toThrow(
      'The storage did not take the file',
    )
  })
})
`
}

/** A save of the profile, whose answer replaces the cached read. */
function renderProfileUpdate({ scope }: Names): string {
  return `import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

import type { UserProfileChange } from '${scope}/web-ui'

import { getProfile } from '@/~sdk/profile/get-profile'
import { useUpdateProfile } from '@/~sdk/profile/update-profile'

export function useUserProfileUpdate() {
  const queryClient = useQueryClient()
  const { mutateAsync } = useUpdateProfile({
    // Every screen that shows the profile reads the change at once.
    onSuccess: (profile) => {
      queryClient.setQueryData(getProfile.key(), profile)
    },
  })

  return useCallback(
    (change: UserProfileChange) =>
      mutateAsync({
        body: change,
      }),
    [
      mutateAsync,
    ],
  )
}
`
}

function renderProfileUpdateTest({ scope }: Names): string {
  return `import { act, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderHookWithProviders } from '@turystack/react-testing'

import { useUserProfileUpdate } from './use-user-profile-update'
import { makeProfile } from '@/support/test/fixtures/profile'
import { getProfile, useGetProfile } from '@/~sdk/profile/get-profile'
import { answerWith } from '${scope}/web-ui/testing'
import { updateProfile } from '@/~sdk/profile/update-profile'

const read = vi.fn()
const save = vi.fn()

answerWith(getProfile, read)
answerWith(updateProfile, save)

describe('useUserProfileUpdate', () => {
  it('saves the change, and puts the profile it answers in place of the cached read', async () => {
    read.mockResolvedValue(makeProfile())
    save.mockResolvedValue(
      makeProfile({
        name: 'Ana Souza',
      }),
    )

    const { result } = renderHookWithProviders(() => ({
      profile: useGetProfile(),
      update: useUserProfileUpdate(),
    }))

    await waitFor(() => {
      expect(result.current.profile.data?.user.name).toBe('Ana Ribeiro')
    })

    await act(() =>
      result.current.update({
        name: 'Ana Souza',
      }),
    )

    expect(save).toHaveBeenCalledWith({
      body: {
        name: 'Ana Souza',
      },
    })
    await waitFor(() => {
      expect(result.current.profile.data?.user.name).toBe('Ana Souza')
    })
    expect(read).toHaveBeenCalledTimes(1)
  })
})
`
}

/** The way out: the session ended at the API, then the browser to sign-in. */
function renderSignOut({ scope }: Names): string {
  return `import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

import { isSessionEnded, useSession } from '${scope}/oauth-clients/react'

import { useSignOut } from '@/~sdk/session/sign-out'

export function useUserSignOut() {
  const queryClient = useQueryClient()
  const { expire } = useSession()
  const { mutateAsync } = useSignOut()

  return useCallback(async () => {
    try {
      await mutateAsync()
    } catch (error) {
      const sessionEnded = isSessionEnded(error)

      // A session still alive at the API keeps the person here, and the menu says so.
      if (!sessionEnded) {
        throw error
      }
    }

    queryClient.removeQueries()
    expire()
  }, [
    expire,
    mutateAsync,
    queryClient,
  ])
}
`
}

function renderSignOutTest({ scope }: Names): string {
  return `import { act } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { apiFailure, renderHookWithProviders } from '@turystack/react-testing'

import { useSession } from '${scope}/oauth-clients/react'

import { useUserSignOut } from './use-user-sign-out'
import { answerWith } from '${scope}/web-ui/testing'
import { signOut } from '@/~sdk/session/sign-out'

const end = vi.fn()

answerWith(signOut, end)

function mount() {
  return renderHookWithProviders(() => ({
    session: useSession(),
    signOut: useUserSignOut(),
  }))
}

describe('useUserSignOut', () => {
  it('ends the session at the API, then sends the browser to sign-in', async () => {
    end.mockResolvedValue(undefined)

    const { result } = mount()

    await act(() => result.current.signOut())

    expect(end).toHaveBeenCalledTimes(1)
    expect(result.current.session.expire).toHaveBeenCalledTimes(1)
  })

  it('goes to sign-in as well when the session had already ended', async () => {
    end.mockRejectedValue(apiFailure(401, 'access.unauthorized', 'Unauthorized.'))

    const { result } = mount()

    await act(() => result.current.signOut())

    expect(result.current.session.expire).toHaveBeenCalled()
  })

  it('keeps the person here, rejecting, when the API could not sign them out', async () => {
    end.mockRejectedValue(apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'))

    const { result } = mount()

    await expect(act(() => result.current.signOut())).rejects.toMatchObject({
      status: 503,
    })
    expect(result.current.session.expire).not.toHaveBeenCalled()
  })
})
`
}

/**
 * The person's own security: the sessions read and every write that changes
 * them. What an accepted write makes stale is said in the SDK's config.
 */
function renderSecurity({ audience, scope }: Names): string {
  return `import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

import { useInfiniteDataOutcome } from '@turystack/react-hooks'

import { permittedOutcomeOf, usePermissionReason } from '${scope}/web-ui'
import type {
// turystack:if email_verification
  UserContactCodeCheck,
  UserContactCodeRequest,
// turystack:end
// turystack:if email_proof
  UserEmailChangeConfirmation,
  UserEmailChangeRequest,
// turystack:end
// turystack:if sign_in_password
  UserPasswordChange,
// turystack:end
// turystack:if phone_proof
  UserPhoneChangeConfirmation,
  UserPhoneChangeRequest,
// turystack:end
} from '${scope}/web-ui'

// turystack:if email_proof
import { useConfirmEmailChange } from '@/~sdk/profile/confirm-email-change'
// turystack:end
// turystack:if phone_proof
import { useConfirmPhoneChange } from '@/~sdk/profile/confirm-phone-change'
// turystack:end
import { getProfile } from '@/~sdk/profile/get-profile'
// turystack:if email_proof
import { useRequestEmailChange } from '@/~sdk/profile/request-email-change'
// turystack:end
// turystack:if phone_proof
import { useRequestPhoneChange } from '@/~sdk/profile/request-phone-change'
// turystack:end
// turystack:if email_verification
import { useSendVerificationCode } from '@/~sdk/profile/send-verification-code'
import { useVerifyContact } from '@/~sdk/profile/verify-contact'
// turystack:end
import {
  type ListSessionsData,
  listSessions,
} from '@/~sdk/session/list-sessions'
import { useRevokeOtherSessions } from '@/~sdk/session/revoke-other-sessions'
import { useRevokeSession } from '@/~sdk/session/revoke-session'
// turystack:if sign_in_password
import { useChangePassword } from '@/~sdk/user/change-password'
// turystack:end
// turystack:if sign_in_social
import { useDeleteUserSocialIdentity } from '@/~sdk/user-social-identity/delete-user-social-identity'
// turystack:end

// A session used again while the list is read moves up a page: it is shown once.
function sessionsOf(pages: ListSessionsData[]) {
  const shown = new Set<string>()

  return pages
    .flatMap((page) => page.data)
    .filter((session) => {
      const isShown = shown.has(session.session_id)

      shown.add(session.session_id)

      return !isShown
    })
}

export function useUserSecurity({
  readsSessions,
}: {
  readsSessions: boolean
}) {
  const queryClient = useQueryClient()
  const read = usePermissionReason([
    '${audience}:session.read',
  ])
  const sessionsQuery = useInfiniteQuery({
    ...listSessions.infinite(),
    enabled: readsSessions && read.enabled,
  })
  const sessionsRead = useInfiniteDataOutcome({
    query: sessionsQuery,
    select: sessionsOf,
  })
  const sessions = {
    ...sessionsRead,
    failedMore: sessionsQuery.isFetchNextPageError,
    outcome: permittedOutcomeOf(read, sessionsRead.outcome),
  }

  const readSessionsAgain = useCallback(
    () =>
      queryClient.invalidateQueries({
        queryKey: listSessions.key(),
      }),
    [
      queryClient,
    ],
  )

// turystack:if sign_in_password
  const passwordChange = useChangePassword()
// turystack:end
// turystack:if email_verification
  const codeRequest = useSendVerificationCode()
  const contactCheck = useVerifyContact({
    onSuccess: (profile) => {
      queryClient.setQueryData(getProfile.key(), profile)
    },
  })
// turystack:end
// turystack:if email_proof
  const emailChangeRequest = useRequestEmailChange()
  const emailChangeConfirmation = useConfirmEmailChange({
    onSuccess: (profile) => {
      queryClient.setQueryData(getProfile.key(), profile)
    },
  })
// turystack:end
// turystack:if phone_proof
  const phoneChangeRequest = useRequestPhoneChange()
  const phoneChangeConfirmation = useConfirmPhoneChange({
    onSuccess: (profile) => {
      queryClient.setQueryData(getProfile.key(), profile)
    },
  })
// turystack:end
  const sessionEnd = useRevokeSession({
    // A refusal may mean the session was already gone: read them again either way.
    onError: readSessionsAgain,
  })
  const othersEnd = useRevokeOtherSessions({
    onError: readSessionsAgain,
  })
// turystack:if sign_in_social
  const socialIdentityUnlink = useDeleteUserSocialIdentity({
    // A refusal may mean it was unlinked elsewhere, or is now the only way in: read them again.
    onError: () => {
      void queryClient.invalidateQueries({
        queryKey: getProfile.key(),
      })
    },
    onSuccess: (profile) => {
      queryClient.setQueryData(getProfile.key(), profile)
    },
  })
// turystack:end

// turystack:if sign_in_password
  const changePassword = useCallback(
    (change: UserPasswordChange) =>
      passwordChange.mutateAsync({
        body: change,
      }),
    [
      passwordChange.mutateAsync,
    ],
  )
// turystack:end
// turystack:if email_verification
  const sendVerificationCode = useCallback(
    (request: UserContactCodeRequest) =>
      codeRequest.mutateAsync({
        body: request,
      }),
    [
      codeRequest.mutateAsync,
    ],
  )
  const verifyContact = useCallback(
    (check: UserContactCodeCheck) =>
      contactCheck.mutateAsync({
        body: check,
      }),
    [
      contactCheck.mutateAsync,
    ],
  )
// turystack:end
// turystack:if email_proof
  const requestEmailChange = useCallback(
    (request: UserEmailChangeRequest) =>
      emailChangeRequest.mutateAsync({
        body: request,
      }),
    [
      emailChangeRequest.mutateAsync,
    ],
  )
  const confirmEmailChange = useCallback(
    (confirmation: UserEmailChangeConfirmation) =>
      emailChangeConfirmation.mutateAsync({
        body: confirmation,
      }),
    [
      emailChangeConfirmation.mutateAsync,
    ],
  )
// turystack:end
// turystack:if phone_proof
  const requestPhoneChange = useCallback(
    (request: UserPhoneChangeRequest) =>
      phoneChangeRequest.mutateAsync({
        body: request,
      }),
    [
      phoneChangeRequest.mutateAsync,
    ],
  )
  const confirmPhoneChange = useCallback(
    (confirmation: UserPhoneChangeConfirmation) =>
      phoneChangeConfirmation.mutateAsync({
        body: confirmation,
      }),
    [
      phoneChangeConfirmation.mutateAsync,
    ],
  )
// turystack:end
  const revokeSession = useCallback(
    (sessionId: string) =>
      sessionEnd.mutateAsync({
        session_id: sessionId,
      }),
    [
      sessionEnd.mutateAsync,
    ],
  )
  const revokeOtherSessions = useCallback(
    () => othersEnd.mutateAsync(),
    [
      othersEnd.mutateAsync,
    ],
  )
// turystack:if sign_in_social
  const unlinkSocialIdentity = useCallback(
    (userSocialIdentityId: string) =>
      socialIdentityUnlink.mutateAsync({
        user_social_identity_id: userSocialIdentityId,
      }),
    [
      socialIdentityUnlink.mutateAsync,
    ],
  )
// turystack:end

  return {
// turystack:if sign_in_password
    changePassword,
// turystack:end
// turystack:if email_proof
    confirmEmailChange,
// turystack:end
// turystack:if phone_proof
    confirmPhoneChange,
// turystack:end
// turystack:if email_proof
    requestEmailChange,
// turystack:end
// turystack:if phone_proof
    requestPhoneChange,
// turystack:end
    revokeOtherSessions,
    revokeSession,
// turystack:if email_verification
    sendVerificationCode,
// turystack:end
    sessions,
// turystack:if sign_in_social
    unlinkSocialIdentity,
// turystack:end
// turystack:if email_verification
    verifyContact,
// turystack:end
  }
}
`
}

function renderSecurityTest({ audience, scope, sessionMethod }: Names): string {
  return `import { act, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

// turystack:if sign_in_social
import { apiFailure, renderHookWithProviders } from '@turystack/react-testing'
// turystack:else
import { renderHookWithProviders } from '@turystack/react-testing'
// turystack:end
import type { PermissionId } from '@turystack/react-ui'

import { useUserSecurity } from './use-user-security'
import { makeProfile } from '@/support/test/fixtures/profile'
import { getProfile, useGetProfile } from '@/~sdk/profile/get-profile'
import { answerWith } from '${scope}/web-ui/testing'
// turystack:if email_proof
import { confirmEmailChange } from '@/~sdk/profile/confirm-email-change'
// turystack:end
// turystack:if phone_proof
import { confirmPhoneChange } from '@/~sdk/profile/confirm-phone-change'
// turystack:end
// turystack:if email_proof
import { requestEmailChange } from '@/~sdk/profile/request-email-change'
// turystack:end
// turystack:if phone_proof
import { requestPhoneChange } from '@/~sdk/profile/request-phone-change'
// turystack:end
// turystack:if email_verification
import { sendVerificationCode } from '@/~sdk/profile/send-verification-code'
import { verifyContact } from '@/~sdk/profile/verify-contact'
// turystack:end
import { listSessions } from '@/~sdk/session/list-sessions'
import { revokeOtherSessions } from '@/~sdk/session/revoke-other-sessions'
import { revokeSession } from '@/~sdk/session/revoke-session'
// turystack:if sign_in_password
import { changePassword } from '@/~sdk/user/change-password'
// turystack:end
// turystack:if sign_in_social
import { deleteUserSocialIdentity } from '@/~sdk/user-social-identity/delete-user-social-identity'
// turystack:end

const answers = {
// turystack:if sign_in_password
  changePassword: vi.fn(),
// turystack:end
// turystack:if email_proof
  confirmEmailChange: vi.fn(),
// turystack:end
// turystack:if phone_proof
  confirmPhoneChange: vi.fn(),
// turystack:end
  endOthers: vi.fn(),
  endSession: vi.fn(),
  profile: vi.fn(),
// turystack:if email_proof
  requestEmailChange: vi.fn(),
// turystack:end
// turystack:if phone_proof
  requestPhoneChange: vi.fn(),
// turystack:end
// turystack:if email_verification
  sendCode: vi.fn(),
// turystack:end
  sessions: vi.fn(),
// turystack:if sign_in_social
  unlinkSocialIdentity: vi.fn(),
// turystack:end
// turystack:if email_verification
  verifyContact: vi.fn(),
// turystack:end
}

answerWith(getProfile, answers.profile)
answerWith(listSessions, answers.sessions)
// turystack:if sign_in_password
answerWith(changePassword, answers.changePassword)
// turystack:end
// turystack:if email_proof
answerWith(requestEmailChange, answers.requestEmailChange)
answerWith(confirmEmailChange, answers.confirmEmailChange)
// turystack:end
// turystack:if phone_proof
answerWith(requestPhoneChange, answers.requestPhoneChange)
answerWith(confirmPhoneChange, answers.confirmPhoneChange)
// turystack:end
// turystack:if email_verification
answerWith(sendVerificationCode, answers.sendCode)
answerWith(verifyContact, answers.verifyContact)
// turystack:end
answerWith(revokeSession, answers.endSession)
answerWith(revokeOtherSessions, answers.endOthers)
// turystack:if sign_in_social
answerWith(deleteUserSocialIdentity, answers.unlinkSocialIdentity)
// turystack:end

const SESSION = {
  current: true,
  device: 'Chrome on macOS',
  last_used_at: '2026-09-07T09:41:33.000Z',
  location: null,
  method: '${sessionMethod}',
  session_id: 'ses_00UTbTz3Q02vbMIZo4Vbukdc',
}

function pageOf(page: number, totalPages: number, data = [
  SESSION,
]) {
  return {
    data,
    meta: {
      limit: 10,
      mode: 'page',
      page,
      total_items: data.length * totalPages,
      total_pages: totalPages,
    },
  }
}

function mount(
  readsSessions = true,
  permissions: PermissionId[] = [
    '${audience}:session.read',
  ],
) {
  answers.profile.mockResolvedValue(makeProfile())
  answers.sessions.mockResolvedValue(pageOf(1, 1))

  return renderHookWithProviders(() => ({
    profile: useGetProfile(),
    security: useUserSecurity({
      readsSessions,
    }),
  }), {
    permissions,
  })
}

describe('useUserSecurity', () => {
  it('reads no session while the sessions are not on screen', async () => {
    answers.sessions.mockClear()

    const { result } = mount(false)

    await waitFor(() => {
      expect(result.current.profile.data).toBeDefined()
    })
    expect(answers.sessions).not.toHaveBeenCalled()
  })

  it('says why instead of the sessions, and asks for none, without the permission @denial-visible', async () => {
    answers.sessions.mockClear()

    const { result } = mount(true, [])

    await waitFor(() => {
      expect(result.current.profile.data).toBeDefined()
    })
    expect(result.current.security.sessions.outcome.status).toBe('denied')
    expect(answers.sessions).not.toHaveBeenCalled()
  })

  it('reads where the person is signed in, and says no page is left', async () => {
    const { result } = mount()

    await waitFor(() => {
      expect(result.current.security.sessions).toMatchObject({
        failedMore: false,
        hasMore: false,
        outcome: {
          data: [
            SESSION,
          ],
          status: 'success',
        },
      })
    })
  })

  it('reads the next page in the mode the contract answered, each session once', async () => {
    const other = {
      ...SESSION,
      current: false,
      session_id: 'ses_00UTbU0Bu02xMA93d06bFB9E',
    }
    const { result } = mount()

    await waitFor(() => {
      expect(result.current.security.sessions.outcome.status).toBe('success')
    })
    answers.sessions.mockReset()
    answers.sessions
      .mockResolvedValueOnce(pageOf(1, 2))
      .mockResolvedValueOnce(
        pageOf(2, 2, [
          SESSION,
          other,
        ]),
      )
    await act(() => result.current.security.sessions.outcome.retry())

    await waitFor(() => {
      expect(result.current.security.sessions.hasMore).toBe(true)
    })
    act(() => result.current.security.sessions.onLoadMore())

    await waitFor(() => {
      expect(result.current.security.sessions.outcome).toMatchObject({
        data: [
          SESSION,
          other,
        ],
        status: 'success',
      })
    })
    expect(answers.sessions).toHaveBeenLastCalledWith({
      page: 2,
    })
    expect(result.current.security.sessions.hasMore).toBe(false)
  })

  it('keeps the sessions read when a further page fails, and says so', async () => {
    const { result } = mount()

    await waitFor(() => {
      expect(result.current.security.sessions.outcome.status).toBe('success')
    })
    answers.sessions.mockReset()
    answers.sessions
      .mockResolvedValueOnce(pageOf(1, 2))
      .mockRejectedValueOnce(new Error('offline'))
    await act(() => result.current.security.sessions.outcome.retry())
    await waitFor(() => {
      expect(result.current.security.sessions.hasMore).toBe(true)
    })
    act(() => result.current.security.sessions.onLoadMore())

    await waitFor(() => {
      expect(result.current.security.sessions.failedMore).toBe(true)
    })
    expect(result.current.security.sessions.outcome.status).toBe('success')
  })

// turystack:if sign_in_password
  it('changes the password, then reads the sessions and the profile again', async () => {
    answers.changePassword.mockResolvedValue(undefined)

    const { result } = mount()

    await waitFor(() => {
      expect(result.current.security.sessions.outcome.status).toBe('success')
    })
    await act(() =>
      result.current.security.changePassword({
        current_password: 'old-password',
        password: 'a-new-password',
      }),
    )

    expect(answers.changePassword).toHaveBeenCalledWith({
      body: {
        current_password: 'old-password',
        password: 'a-new-password',
      },
    })
    await waitFor(() => {
      expect(answers.sessions).toHaveBeenCalledTimes(2)
    })
  })

// turystack:end
// turystack:if email_verification
  it('sends a code, and puts the profile the check answers in place of the cached read', async () => {
    answers.sendCode.mockResolvedValue({
      resend_available_at: '2026-09-07T09:42:00.000Z',
    })
    answers.verifyContact.mockResolvedValue(
      makeProfile({
        email_verified: true,
        name: 'Ana Verificada',
      }),
    )

    const { result } = mount()

    await waitFor(() => {
      expect(result.current.profile.data).toBeDefined()
    })
    await act(() =>
      result.current.security.sendVerificationCode({
        channel: 'email',
      }),
    )
    await act(() =>
      result.current.security.verifyContact({
        channel: 'email',
        code: '123456',
      }),
    )

    expect(answers.sendCode).toHaveBeenCalledWith({
      body: {
        channel: 'email',
      },
    })
    await waitFor(() => {
      expect(result.current.profile.data?.user.name).toBe('Ana Verificada')
    })
  })

// turystack:end
// turystack:if email_proof
  it('asks for a code to the new address, and puts the profile the confirmation answers in place of the cached read', async () => {
    answers.requestEmailChange.mockResolvedValue({
      resend_available_at: '2026-09-07T09:42:00.000Z',
    })
    answers.confirmEmailChange.mockResolvedValue(
      makeProfile({
        email: 'ana.nova@acme.test',
      }),
    )

    const { result } = mount()

    await waitFor(() => {
      expect(result.current.profile.data).toBeDefined()
    })
    await act(() =>
      result.current.security.requestEmailChange({
        email: 'ana.nova@acme.test',
      }),
    )
    await act(() =>
      result.current.security.confirmEmailChange({
        code: '123456',
        email: 'ana.nova@acme.test',
      }),
    )

    expect(answers.requestEmailChange).toHaveBeenCalledWith({
      body: {
        email: 'ana.nova@acme.test',
      },
    })
    await waitFor(() => {
      expect(result.current.profile.data?.user.email).toBe('ana.nova@acme.test')
    })
  })

// turystack:end
// turystack:if phone_proof
  it('asks for a code to the new number, and puts the profile the confirmation answers in place of the cached read', async () => {
    answers.requestPhoneChange.mockResolvedValue({
      resend_available_at: '2026-09-07T09:42:00.000Z',
    })
    answers.confirmPhoneChange.mockResolvedValue(
      makeProfile({
        phone: '+5511987654321',
      }),
    )

    const { result } = mount()

    await waitFor(() => {
      expect(result.current.profile.data).toBeDefined()
    })
    await act(() =>
      result.current.security.requestPhoneChange({
        phone: '+5511987654321',
      }),
    )
    await act(() =>
      result.current.security.confirmPhoneChange({
        code: '123456',
        phone: '+5511987654321',
      }),
    )

    expect(answers.requestPhoneChange).toHaveBeenCalledWith({
      body: {
        phone: '+5511987654321',
      },
    })
    await waitFor(() => {
      expect(result.current.profile.data?.user.phone).toBe('+5511987654321')
    })
  })

// turystack:end
// turystack:if sign_in_social
  it('unlinks a provider account, and puts the profile the write answers in place of the cached read', async () => {
    answers.unlinkSocialIdentity.mockResolvedValue(
      makeProfile({
        name: 'Ana Desvinculada',
      }),
    )

    const { result } = mount()

    await waitFor(() => {
      expect(result.current.profile.data).toBeDefined()
    })
    await act(() =>
      result.current.security.unlinkSocialIdentity('usi_00UTbTGAT02vptbQdLyYx7M8'),
    )

    expect(answers.unlinkSocialIdentity).toHaveBeenCalledWith({
      user_social_identity_id: 'usi_00UTbTGAT02vptbQdLyYx7M8',
    })
    await waitFor(() => {
      expect(result.current.profile.data?.user.name).toBe('Ana Desvinculada')
    })
  })

  it('reads the profile again when the unlinking is refused', async () => {
    answers.unlinkSocialIdentity.mockRejectedValue(
      apiFailure(404, 'iam.social_identity_not_found', 'Social identity not found'),
    )

    const { result } = mount()

    await waitFor(() => {
      expect(result.current.profile.data).toBeDefined()
    })
    answers.profile.mockClear()
    await act(async () => {
      await result.current.security
        .unlinkSocialIdentity('usi_00UTbTGAT02vptbQdLyYx7M8')
        .catch(() => undefined)
    })

    await waitFor(() => {
      expect(answers.profile).toHaveBeenCalledTimes(1)
    })
  })

// turystack:end
  it('ends one session and the others, reading the sessions again after each', async () => {
    answers.endSession.mockResolvedValue(undefined)
    answers.endOthers.mockResolvedValue({
      revoked: 1,
    })

    const { result } = mount()

    await waitFor(() => {
      expect(result.current.security.sessions.outcome.status).toBe('success')
    })
    await act(() => result.current.security.revokeSession(SESSION.session_id))
    await act(() => result.current.security.revokeOtherSessions())

    expect(answers.endSession).toHaveBeenCalledWith({
      session_id: SESSION.session_id,
    })
    expect(answers.endOthers).toHaveBeenCalledOnce()
    await waitFor(() => {
      expect(answers.sessions).toHaveBeenCalledTimes(3)
    })
  })
})
`
}

/**
 * The deletion of the person's own account: what it reaches, read while the
 * confirmation is open, and the write, after which the way out is the one of
 * every sign-out — the API ended the sessions, and the browser goes to sign-in.
 */
function renderDeletion(): string {
  return `import { useQuery } from '@tanstack/react-query'
import { useCallback, useState } from 'react'

import { useDataOutcome } from '@turystack/react-hooks'

import { deleteAccount, useDeleteAccount } from '@/~sdk/profile/delete-account'
import { useUserSignOut } from '@/features/account/hooks/use-user-sign-out/use-user-sign-out'

export function useUserAccountDeletion() {
  const [open, setOpen] = useState(false)
  const impact = useDataOutcome({
    // What deleting the account reaches, read only while the confirmation is open.
    query: useQuery({
      ...deleteAccount.impact({}),
      enabled: open,
    }),
  })
  const { mutateAsync } = useDeleteAccount()
  const signOut = useUserSignOut()

  const onDeleteAccount = useCallback(async () => {
    await mutateAsync()
    await signOut()
  }, [
    mutateAsync,
    signOut,
  ])

  return {
    impact,
    onDeleteAccount,
    onOpenChange: setOpen,
    open,
  }
}
`
}

function renderDeletionTest({ scope }: Names): string {
  return `import { act, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiFailure, renderHookWithProviders } from '@turystack/react-testing'

import { useSession } from '${scope}/oauth-clients/react'

import { useUserAccountDeletion } from './use-user-account-deletion'
import { answerWith } from '${scope}/web-ui/testing'
import { deleteAccount } from '@/~sdk/profile/delete-account'
import { getProfileImpact } from '@/~sdk/profile/get-profile-impact'
import { signOut } from '@/~sdk/session/sign-out'

const end = vi.fn()
const read = vi.fn()
const remove = vi.fn()

answerWith(getProfileImpact, read)
answerWith(deleteAccount, remove)
answerWith(signOut, end)

const IMPACT = {
  action: 'delete_account',
  blocking: [],
  impacted: [],
  notice: null,
  reversible: false,
}

function mount() {
  return renderHookWithProviders(() => ({
    deletion: useUserAccountDeletion(),
    session: useSession(),
  }))
}

beforeEach(() => {
  end.mockClear()
  read.mockReset().mockResolvedValue(IMPACT)
  remove.mockReset()
})

describe('useUserAccountDeletion', () => {
  it('reads what the deletion reaches only once the confirmation opens', async () => {
    const { result } = mount()

    expect(read).not.toHaveBeenCalled()

    act(() => result.current.deletion.onOpenChange(true))

    await waitFor(() => {
      expect(result.current.deletion.impact).toMatchObject({
        data: IMPACT,
        status: 'success',
      })
    })
    expect(result.current.deletion.open).toBe(true)
    expect(read).toHaveBeenCalledWith({
      action: 'delete_account',
    })
  })

  it('deletes the account, then leaves for sign-in: the deletion ended the session', async () => {
    remove.mockResolvedValue(undefined)
    end.mockRejectedValue(apiFailure(401, 'access.unauthorized', 'Unauthorized.'))

    const { result } = mount()

    await act(() => result.current.deletion.onDeleteAccount())

    expect(remove).toHaveBeenCalledTimes(1)
    expect(result.current.session.expire).toHaveBeenCalled()
  })

  it('keeps the person signed in, rejecting, when the deletion is refused', async () => {
    remove.mockRejectedValue(apiFailure(422, 'iam.last_operator', 'Last operator'))

    const { result } = mount()

    await expect(
      act(() => result.current.deletion.onDeleteAccount()),
    ).rejects.toMatchObject({
      status: 422,
    })
    expect(end).not.toHaveBeenCalled()
  })
})
`
}

/**
 * The language switched in the header, saved to the profile: one save after
 * another, and none landing under a newer read.
 */
function renderLocaleSave({ scope }: Names): string {
  return `import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

import type { ApplicationLocale } from '${scope}/web-ui'

import { getProfile } from '@/~sdk/profile/get-profile'
import { useUpdateProfile } from '@/~sdk/profile/update-profile'

export function useUserLocaleSave() {
  const queryClient = useQueryClient()
  const { mutateAsync } = useUpdateProfile({
    // A failed save reads the profile again, so the switch goes back to what the server kept.
    onError: () => {
      void queryClient.invalidateQueries({
        queryKey: getProfile.key(),
      })
    },
    onMutate: () =>
      queryClient.cancelQueries({
        queryKey: getProfile.key(),
      }),
    onSuccess: (profile) => {
      queryClient.setQueryData(getProfile.key(), profile)
    },
    // One save after another, so the profile ends on the last choice.
    scope: {
      id: 'user-profile-locale',
    },
  })

  return useCallback(
    (locale: ApplicationLocale) =>
      mutateAsync({
        body: {
          locale,
        },
      }),
    [
      mutateAsync,
    ],
  )
}
`
}

function renderLocaleSaveTest({ scope }: Names, baseLocale: string): string {
  return `import { act, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { apiFailure, renderHookWithProviders } from '@turystack/react-testing'

import { useUserLocaleSave } from './use-user-locale-save'
import { makeProfile } from '@/support/test/fixtures/profile'
import { getProfile, useGetProfile } from '@/~sdk/profile/get-profile'
import { answerWith } from '${scope}/web-ui/testing'
import { updateProfile } from '@/~sdk/profile/update-profile'

const read = vi.fn()
const save = vi.fn()

answerWith(getProfile, read)
answerWith(updateProfile, save)

describe('useUserLocaleSave', () => {
  it('runs one save after another, so the profile ends on the last choice', async () => {
    const answers: (() => void)[] = []

    save.mockImplementation(
      ({ body }: { body: { locale: string } }) =>
        new Promise((resolve) => {
          answers.push(() =>
            resolve(
              makeProfile({
                locale: body.locale,
              }),
            ),
          )
        }),
    )

    const { result } = renderHookWithProviders(() => useUserLocaleSave())

    act(() => {
      void result.current('${baseLocale}')
      void result.current('${baseLocale}')
    })

    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    act(() => answers[0]?.())
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2))
    act(() => answers[1]?.())
  })

  it('reads the profile again when the save is refused', async () => {
    read.mockResolvedValue(makeProfile())
    save.mockRejectedValue(
      apiFailure(400, 'validation.invalid_payload', 'Invalid payload'),
    )

    const { result } = renderHookWithProviders(() => ({
      profile: useGetProfile(),
      save: useUserLocaleSave(),
    }))

    await waitFor(() => {
      expect(result.current.profile.data).toBeDefined()
    })
    await act(async () => {
      await result.current.save('${baseLocale}').catch(() => undefined)
    })

    await waitFor(() => {
      expect(read).toHaveBeenCalledTimes(2)
    })
  })
})
`
}

/**
 * The shell's account, as this app reads it: the profile in its outcomes,
 * who is signed in, the way out and, with more than one language, the
 * switch's save.
 */
function renderAccount({ scope }: Names, multilingual: boolean): string {
  return `import { useKeptDataOutcome } from '${scope}/web-ui'

import { useGetProfile } from '@/~sdk/profile/get-profile'
import type { Profile } from '@/~sdk/types/profile'
${multilingual ? "import { useUserLocaleSave } from '@/features/account/hooks/use-user-locale-save/use-user-locale-save'\n" : ''}import { useUserSignOut } from '@/features/account/hooks/use-user-sign-out/use-user-sign-out'

// A signed-in person always has a profile: empty is never an outcome of its read.
function never() {
  return false
}

export function useUserAccount() {
  const outcome = useKeptDataOutcome<Profile>({
    empty: never,
    query: useGetProfile(),
  })
  const profile = outcome.status === 'success' ? outcome.data : undefined
  const signOut = useUserSignOut()
${multilingual ? '  const saveLocale = useUserLocaleSave()\n' : ''}
  return {
${
  multilingual
    ? `    locale: {
      onSave: saveLocale,
      saved: profile?.user.locale,
    },
`
    : ''
}    outcome,
    profile,
    signOut,
  }
}
`
}

function renderAccountTest(
  { denial, scope }: Names,
  multilingual: boolean,
): string {
  return `import { waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { apiFailure, renderHookWithProviders } from '@turystack/react-testing'

import { useUserAccount } from './use-user-account'
import { makeProfile } from '@/support/test/fixtures/profile'
import { answerWith } from '${scope}/web-ui/testing'
import { getProfile } from '@/~sdk/profile/get-profile'

const read = vi.fn()

answerWith(getProfile, read)

describe('useUserAccount', () => {
  it('reads who is signed in, with the way out${multilingual ? ' and the language the profile holds' : ''}', async () => {
    read.mockResolvedValue(makeProfile())

    const { result } = renderHookWithProviders(() => useUserAccount())

    await waitFor(() => {
      expect(result.current.profile?.user.name).toBe('Ana Ribeiro')
    })
    expect(result.current.outcome.status).toBe('success')
    expect(result.current.signOut).toBeTypeOf('function')
${
  multilingual
    ? `    expect(result.current.locale.saved).toBe(
      result.current.profile?.user.locale,
    )
    expect(result.current.locale.onSave).toBeTypeOf('function')
`
    : ''
}  })

  it('holds no profile while the read is refused, and says why in its outcome', async () => {
    read.mockRejectedValue(
      apiFailure(403, ${denial}),
    )

    const { result } = renderHookWithProviders(() => useUserAccount())

    await waitFor(() => {
      expect(result.current.outcome.status).toBe('denied')
    })
    expect(result.current.profile).toBeUndefined()
  })
})
`
}

/**
 * The root's provider: what the session may do, the zone of every date and,
 * with more than one language, the language — all from the profile.
 */
function renderProfileProvider(
  { scope }: Names,
  multilingual: boolean,
): string {
  const pieces = [
    'UserPermissionsProvider',
    'useKeptDataOutcome',
    ...(multilingual
      ? [
          'useUserProfileLocale',
        ]
      : []),
    'useUserProfileTimeZone',
  ]

  return `import { useEffect } from 'react'

import { useSession } from '${scope}/oauth-clients/react'
import { ${pieces.join(', ')} } from '${scope}/web-ui'

import type { UserProfileProviderProps } from '@/features/account/components/user-profile-provider/user-profile-provider.types'
import { useGetProfile } from '@/~sdk/profile/get-profile'
import type { Profile } from '@/~sdk/types/profile'

function never() {
  return false
}

export function UserProfileProvider({ children }: UserProfileProviderProps) {
  const { expire } = useSession()
  const query = useGetProfile()
  const outcome = useKeptDataOutcome<Profile>({
    empty: never,
    query,
  })
  // Every session reads its own profile: refused, the app itself is closed to it.
  const closed = outcome.status === 'denied'
  const profile = outcome.status === 'success' ? outcome.data : undefined
  // Unknown while it loads, so nothing reads as denied meanwhile.
  const loading = outcome.status === 'pending'

  useEffect(() => {
    if (closed) {
      expire()
    }
  }, [
    closed,
    expire,
  ])

  useUserProfileTimeZone(profile?.user.time_zone)
${multilingual ? '  useUserProfileLocale(profile?.user.locale)\n' : ''}
  return (
    <UserPermissionsProvider
      loading={loading}
      permissions={profile?.permissions ?? []}
    >
      {children}
    </UserPermissionsProvider>
  )
}
`
}

function renderProfileProviderTest({ permission, scope }: Names): string {
  return `import { screen, waitFor } from '@testing-library/react'
import { useTimeZone } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'

import { apiFailure, renderHookWithProviders, renderWithProviders } from '@turystack/react-testing'
import { Protected } from '@turystack/react-ui'

import { useSession } from '${scope}/oauth-clients/react'
import { UserProfileProvider } from './user-profile-provider'
import { makeProfile } from '@/support/test/fixtures/profile'
import { answerWith } from '${scope}/web-ui/testing'
import { getProfile } from '@/~sdk/profile/get-profile'

const read = vi.fn()

answerWith(getProfile, read)

// The zone dates are shown in, as one more text beside the permission's.
function Zone() {
  return \` · \${useTimeZone()}\`
}

function mount() {
  return renderWithProviders(
    <UserProfileProvider>
      <Protected
        fallback="denied"
        permissionIds={[
          '${permission}',
        ]}
      >
        allowed
      </Protected>
      <Zone />
    </UserProfileProvider>,
  )
}

describe('UserProfileProvider', () => {
  it('lets through what the profile holds, in the zone it holds', async () => {
    read.mockResolvedValue({
      ...makeProfile({
        time_zone: 'Asia/Tokyo',
      }),
      permissions: [
        '${permission}',
      ],
    })

    mount()

    expect(await screen.findByText(/^allowed/u)).toBeDefined()
    await waitFor(() => {
      expect(screen.getByText(/· Asia.Tokyo$/u)).toBeDefined()
    })
  })

  it('denies what the profile does not hold, once it is read', async () => {
    read.mockResolvedValue(makeProfile())

    mount()

    expect(await screen.findByText(/^denied/u)).toBeDefined()
  })

  it('ends the session when the app itself is closed to it, and only then', async () => {
    const { expire } = renderHookWithProviders(() => useSession()).result
      .current

    read.mockRejectedValue(apiFailure(500, 'INTERNAL_SERVER_ERROR', 'Error'))

    const { unmount } = mount()

    await waitFor(() => {
      expect(read).toHaveBeenCalled()
    })
    expect(expire).not.toHaveBeenCalled()
    unmount()

    read.mockRejectedValue(apiFailure(403, 'access.forbidden', 'Forbidden'))
    mount()

    await waitFor(() => {
      expect(expire).toHaveBeenCalled()
    })
  })

  it('denies nothing while the profile is on its way', () => {
    read.mockReturnValue(new Promise(() => undefined))

    mount()

    expect(screen.queryByText(/^denied/u)).toBeNull()
  })
})
`
}

/**
 * Every file of a product app's `features/account`, and the register of its
 * types with `packages/web-ui`.
 */
export function generateAccountFeatureFiles(
  context: AccountFeatureContext,
): GeneratedFiles {
  const names = namesOf(context)
  const { multilingual, secured } = context
  const feature = 'src/features/account'
  const files: GeneratedFiles = {
    [`${feature}/components/user-profile-provider/user-profile-provider.test.tsx`]:
      renderProfileProviderTest(names),
    [`${feature}/components/user-profile-provider/user-profile-provider.tsx`]:
      renderProfileProvider(names, multilingual),
    [`${feature}/components/user-profile-provider/user-profile-provider.types.ts`]: `import type { PropsWithChildren } from 'react'

export type UserProfileProviderProps = PropsWithChildren
`,
    [`${feature}/hooks/use-user-account/use-user-account.test.tsx`]:
      renderAccountTest(names, multilingual),
    [`${feature}/hooks/use-user-account/use-user-account.ts`]: renderAccount(
      names,
      multilingual,
    ),
    [`${feature}/hooks/use-user-avatar-upload/use-user-avatar-upload.test.tsx`]:
      renderAvatarUploadTest(names),
    [`${feature}/hooks/use-user-avatar-upload/use-user-avatar-upload.ts`]:
      renderAvatarUpload(names),
    [`${feature}/hooks/use-user-profile-update/use-user-profile-update.test.tsx`]:
      renderProfileUpdateTest(names),
    [`${feature}/hooks/use-user-profile-update/use-user-profile-update.ts`]:
      renderProfileUpdate(names),
    [`${feature}/hooks/use-user-sign-out/use-user-sign-out.test.tsx`]:
      renderSignOutTest(names),
    [`${feature}/hooks/use-user-sign-out/use-user-sign-out.ts`]:
      renderSignOut(names),
    'src/support/storage-transfer/storage-transfer.client.test.ts':
      renderStorageTransferTest(),
    'src/support/storage-transfer/storage-transfer.client.ts':
      renderStorageTransfer(),
    'src/support/web-ui-register/web-ui-register.types.ts': renderRegister(
      names,
      secured,
    ),
  }

  if (secured) {
    Object.assign(
      files,
      resolveTree(
        {
          [`${feature}/hooks/use-user-account-deletion/use-user-account-deletion.test.tsx`]:
            renderDeletionTest(names),
          [`${feature}/hooks/use-user-account-deletion/use-user-account-deletion.ts`]:
            renderDeletion(),
          [`${feature}/hooks/use-user-security/use-user-security.test.tsx`]:
            renderSecurityTest(names),
          [`${feature}/hooks/use-user-security/use-user-security.ts`]:
            renderSecurity(names),
        },
        context.features,
      ),
    )
  }

  if (multilingual) {
    files[
      `${feature}/hooks/use-user-locale-save/use-user-locale-save.test.tsx`
    ] = renderLocaleSaveTest(names, context.baseLocale)
    files[`${feature}/hooks/use-user-locale-save/use-user-locale-save.ts`] =
      renderLocaleSave(names)
  }

  return files
}
