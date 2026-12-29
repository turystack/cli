// turystack:if content_translation
import { randomUUID } from 'node:crypto'

// turystack:end
import { describe, expect, it } from 'vitest'
// turystack:if content_translation

import { eventually } from '@turystack/nestjs-testing/e2e'

import { CONTENT_LOCALES } from '__SCOPE__/database'
// turystack:end

import { requestAs, type Session, signUp } from '../../support/harness.js'
// turystack:if content_inputs
import { roleTexts } from '../../support/role-texts.js'
// turystack:end

describe('console roles (e2e)', () => {
  function write(owner: Session, name: string) {
    return requestAs(owner, 'console', 'POST', 'roles')
      .send({
        // turystack:if content_inputs
        texts: roleTexts(name),
        // turystack:else
        name,
        // turystack:end
        permissions: [
          'console:member.read',
        ],
      })
      .expect(201)
  }

  it('writes a role of the organization’s own, changes it and withdraws it @console.listRoles:default @console.createRole:default @console.getRole:default @console.updateRole:default @console.deleteRole:default', async () => {
    const owner = await signUp()
    const created = await write(owner, 'Atendimento Ágil')
    const path = `roles/${created.body.role_id}`

    expect(created.body.key).toBe('atendimento-agil')
    // The keys of the person's own account come with every role.
    expect(created.body.permissions).toEqual(
      expect.arrayContaining([
        'console:member.read',
        'console:profile.read',
      ]),
    )

    const listed = await requestAs(
      owner,
      'console',
      'GET',
      'roles?limit=50',
    ).expect(200)
    const kinds = listed.body.data.map((role: { kind: string }) => role.kind)

    expect(kinds).toContain('environment')
    expect(kinds).toContain('organization')
    expect(kinds).not.toContain('platform')

    await requestAs(owner, 'console', 'PATCH', path)
      .send({
        // turystack:if content_inputs
        texts: roleTexts('Atendimento Sênior'),
        // turystack:else
        name: 'Atendimento Sênior',
        // turystack:end
        permissions: [
          'console:member.read',
          'console:member.invite',
        ],
      })
      .expect(200)

    const read = await requestAs(owner, 'console', 'GET', path).expect(200)

    expect(read.body).toMatchObject({
      can: {
        delete: {
          allowed: true,
          reason: null,
        },
      },
      name: 'Atendimento Sênior',
    })
    expect(read.body.permissions).toContain('console:member.invite')

    await requestAs(owner, 'console', 'DELETE', path).expect(204)
    await requestAs(owner, 'console', 'GET', path).expect(404)
  })

  it("answers another organization's role as unavailable in every operation", async () => {
    const owner = await signUp()
    const theirs = await write(await signUp(), 'Atendimento')
    const path = `roles/${theirs.body.role_id}`
    const refused = await Promise.all([
      requestAs(owner, 'console', 'GET', path),
      requestAs(owner, 'console', 'PATCH', path).send({
        // turystack:if content_inputs
        texts: roleTexts('Taken over'),
        // turystack:else
        name: 'Taken over',
        // turystack:end
      }),
      requestAs(owner, 'console', 'DELETE', path),
    ])

    expect(refused.map(({ body, status }) => [
      status,
      body.code,
    ])).toEqual(
      refused.map(() => [
        404,
        'iam.role_unavailable',
      ]),
    )
  })
  // turystack:if content_translation

  it('answers a role in the languages it was not written in, once they are translated, and an edit in the one it was', async () => {
    const [source, target] = CONTENT_LOCALES
    const owner = await signUp()
    const name = `Atendimento ${randomUUID().slice(0, 8)}`
    const created = await requestAs(owner, 'console', 'POST', 'roles')
      .set('x-locale', source)
      .send({
        name,
        permissions: [
          'console:member.read',
        ],
      })
      .expect(201)
    const path = `roles/${created.body.role_id}`
    const translated = await eventually(
      async () =>
        (
          await requestAs(owner, 'console', 'GET', path)
            .set('x-locale', target)
            .expect(200)
        ).body,
      (role) => role.name !== name,
      {
        what: `the name of ${created.body.role_id} in ${target}`,
      },
    )

    expect(created.body.name).toBe(name)
    expect(translated.reference.name).toBe(name)

    await requestAs(owner, 'console', 'DELETE', path).expect(204)
  })
  // turystack:end
})
