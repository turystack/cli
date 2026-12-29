import { describe, expect, it } from 'vitest'

import {
  joinAnother,
  organizationOf,
  requestAs,
// turystack:if workspaces
  type Session,
// turystack:end
  setCookies,
  signIn,
  signUp,
} from '../../support/harness.js'

describe('console session (e2e)', () => {
  it('revokes the session and expires its cookies: it refreshes before and is refused after @console.signOut:default', async () => {
    const account = await signUp()
    const cookie = `refresh_console=${account.refresh_token}`
    const refresh = () =>
      requestAs(
        undefined,
        'auth',
        'POST',
        'refresh?client_id=console',
      ).set('Cookie', cookie)

    await refresh().expect(200)

    const signedOut = await requestAs(
      undefined,
      'console',
      'POST',
      'session:sign-out',
    )
      .set('Cookie', cookie)
      .expect(204)

    expect(setCookies(signedOut)).toEqual([
      expect.stringMatching(/^session_console=;.*Max-Age=0/u),
      expect.stringMatching(/^refresh_console=;.*Max-Age=0/u),
    ])
    await refresh().expect(401)
  })

  it('lists where the person is signed in, and signs the others out at once @console.listSessions:default @console.revokeSession:default @console.revokeOtherSessions:default', async () => {
    const first = await signUp()
// turystack:if sign_in_password
    const second = await signIn({
      __SIGN_IN_CONTACT__: first.__SIGN_IN_CONTACT__,
      password: String(first.password),
    })
// turystack:else
    const second = await signIn(first)
// turystack:end
// turystack:if sign_in_password
    const third = await signIn({
      __SIGN_IN_CONTACT__: first.__SIGN_IN_CONTACT__,
      password: String(first.password),
    })
// turystack:else
    const third = await signIn(first)
// turystack:end
    const listed = await requestAs(
      third,
      'console',
      'GET',
      'sessions',
    ).expect(200)
    const sessions = listed.body.data as {
      current: boolean
      session_id: string
    }[]

    expect(listed.body.meta.total_items).toBe(3)
    expect(sessions[0]).toMatchObject({
      client: 'console',
      current: true,
      device: 'Chrome on macOS',
    })
    expect(sessions[0]).not.toHaveProperty('refresh_token_hash')

    await requestAs(
      third,
      'console',
      'DELETE',
      `sessions/${sessions[1]?.session_id}`,
    ).expect(204)
    await requestAs(second, 'console', 'GET', 'profile').expect(401)

    const revoked = await requestAs(
      third,
      'console',
      'POST',
      'sessions:revoke-others',
    ).expect(200)

    expect(revoked.body).toEqual({
      revoked: 1,
    })
    await requestAs(first, 'console', 'GET', 'profile').expect(401)
    await requestAs(third, 'console', 'GET', 'profile').expect(200)
  })

  it('moves the session to another organization of the person @console.switchSession:default', async () => {
    const person = await signUp()
    const other = await signUp()
    const theirs = await organizationOf(other)
    await joinAnother(other, person)

    const switched = await requestAs(
      person,
      'console',
      'POST',
      'session:switch',
    )
      .send({
        organization_id: theirs,
      })
      .expect(200)

    expect(switched.body).toMatchObject({
      organization: {
        organization_id: theirs,
      },
      role: {
        key: 'member',
      },
    })
    expect(await organizationOf(person)).toBe(theirs)
  })
// turystack:if workspaces

  it('moves the session to a workspace and back to the whole organization, never to one of another organization @console.switchWorkspace:default', async () => {
    const person = await signUp()
    const other = await signUp()
    const workspaceOf = async (session: Session) => {
      const listed = await requestAs(
        session,
        'console',
        'GET',
        'workspaces',
      ).expect(200)

      return listed.body.data[0].workspace_id as string
    }
    const move = (workspaceId: string | null) =>
      requestAs(person, 'console', 'POST', 'session:switch-workspace').send({
        workspace_id: workspaceId,
      })
    const workspaceId = await workspaceOf(person)
    const inside = await move(workspaceId).expect(200)
    const across = await move(null).expect(200)

    expect(inside.body.workspace_id).toBe(workspaceId)
    expect(across.body.workspace_id).toBeNull()
    await move(await workspaceOf(other)).expect(403)
  })
// turystack:end
})
