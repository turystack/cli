import { Inject, Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'
import type {
  OAuthSessionLedger,
  OAuthSessionOpening,
  OAuthSessionRotation,
} from '@turystack/nestjs-oauth'

import {
  CreateProvedSessionOrchestrator,
// turystack:if company
  organizationSchema,
// turystack:end
  RevokeSessionsUseCase,
  RotateSessionUseCase,
  sessionClientSchema,
  sessionMethodSchema,
  userSchema,
// turystack:if workspaces
  workspaceSchema,
// turystack:end
} from '__SCOPE__/iam'

/**
 * The session table as the OAuth server's ledger of sign-ins: what
 * `OAuthModule` is handed as `sessions`. An entry point like a controller —
 * each call is one operation: a sign-in opens a row at the code exchange, each refresh rotates it, a sign-out revokes it.
 */
@Injectable()
export class SessionLedger implements OAuthSessionLedger {
  constructor(
    @Inject(CreateProvedSessionOrchestrator)
    private readonly createProvedSessionOrchestrator: CreateProvedSessionOrchestrator,
    @Inject(RotateSessionUseCase)
    private readonly rotateSessionUseCase: RotateSessionUseCase,
    @Inject(RevokeSessionsUseCase)
    private readonly revokeSessionsUseCase: RevokeSessionsUseCase,
  ) {}

  async open(session: OAuthSessionOpening) {
    const provedSessionCreated = await this.createProvedSessionOrchestrator.execute({
      client: sessionClientSchema.parse(session.client_id),
      expires_at: new Date(session.expires_at),
      ip_address: session.ip_address,
      method: sessionMethodSchema.parse(session.context.method ?? '__SESSION_METHOD__'),
// turystack:if company
      // The scope the sign-in resolved, read back from the OAuth store.
      organization_id: organizationSchema.shape.organization_id
        .nullable()
        .parse(session.context.organization_id ?? null),
// turystack:end
// turystack:if sign_in_password
      password_changed_at: session.context.password_changed_at
        ? new Date(session.context.password_changed_at)
        : null,
// turystack:end
      refresh_token_hash: session.refresh_token_hash,
      user_agent: session.user_agent,
      user_id: userSchema.shape.user_id.parse(session.user_id),
// turystack:if workspaces
      workspace_id: workspaceSchema.shape.workspace_id
        .nullable()
        .parse(session.context.workspace_id ?? null),
// turystack:end
    })

    return {
      session_id: provedSessionCreated.session_id,
    }
  }

  async rotate(rotation: OAuthSessionRotation) {
    const client = sessionClientSchema.optional().safeParse(rotation.client_id)

    // A client the session table does not know opened no session here.
    if (!client.success) {
      return {
        outcome: 'refused' as const,
      }
    }

    return this.rotateSessionUseCase.execute({
      client: client.data,
      expires_at: new Date(rotation.expires_at),
      next_refresh_token_hash: rotation.next_refresh_token_hash,
      refresh_token_hash: rotation.refresh_token_hash,
    }, {
      reader: systemReader(),
    })
  }

  async revoke(revocation: { client_id?: string; refresh_token_hash: string }) {
    const client = sessionClientSchema.optional().safeParse(revocation.client_id)

    if (!client.success) {
      return
    }

    await this.revokeSessionsUseCase.execute({
      client: client.data,
      refresh_token_hash: revocation.refresh_token_hash,
    }, {
      reader: systemReader(),
    })
  }
}
