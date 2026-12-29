import type { IamSessionReader } from '@/database.readers.js'
import type {
  RefreshTokenHash,
  Session,
  SessionRevokeReason,
} from '@/entities/session/index.js'

export type RevokeSessionsInput =
  | {
      // Signing out: the session the refresh token, current or just replaced, belongs to; with a client, only one signed in through it.
      client?: Session['client']
      refresh_token_hash: RefreshTokenHash
    }
  | {
      // Signing out by the access token, when the refresh token ended nothing.
      access_token_session_id: Session['session_id']
      client: Session['client']
    }
  | {
      // One session of the person, from the session list.
      current_session_id?: Session['session_id']
      session_id: Session['session_id']
      user_id: Session['user_id']
    }
  | {
// turystack:if sign_in_password
      // Every live session of the person but the one kept — none kept on a reset or a deletion; with an organization, only the ones acting in it.
// turystack:else
      // Every live session of the person but the one kept — none kept on a deletion; with an organization, only the ones acting in it.
// turystack:end
      keep_session_id?: Session['session_id']
      organization_id?: NonNullable<Session['organization_id']>
// turystack:if sign_in_password
      reason: Extract<
        SessionRevokeReason,
        'account_deleted' | 'password_changed' | 'signed_out_elsewhere'
      >
// turystack:else
      reason: Extract<
        SessionRevokeReason,
        'account_deleted' | 'signed_out_elsewhere'
      >
// turystack:end
      user_id: Session['user_id']
    }

export type RevokeSessionsOptions = {
  reader: IamSessionReader
}
