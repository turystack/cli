import { randomUUID } from 'node:crypto'

import { describe, expect, it } from 'vitest'
// turystack:if content_translation

import { eventually } from '@turystack/nestjs-testing/e2e'

import { CONTENT_LOCALES } from '__SCOPE__/database'
// turystack:end

import { operator, requestAs } from '../../support/harness.js'
// turystack:if content_inputs
import { roleTexts } from '../../support/role-texts.js'
// turystack:end

describe('backoffice roles (e2e)', () => {
  it('writes a role for the team, changes it and withdraws it @backoffice.listRoles:default @backoffice.createRole:default @backoffice.getRole:default @backoffice.updateRole:default @backoffice.deleteRole:default', async () => {
    const staff = await operator()
    const created = await requestAs(staff, 'backoffice', 'POST', 'roles')
      .send({
        // turystack:if content_inputs
        texts: roleTexts(`Suporte ${randomUUID().slice(0, 8)}`),
        // turystack:else
        name: `Suporte ${randomUUID().slice(0, 8)}`,
        // turystack:end
        permissions: [
          'backoffice:member.read',
        ],
      })
      .expect(201)
    const path = `roles/${created.body.role_id}`

    expect(created.body).toMatchObject({
      audience: 'platform',
    })
    expect(created.body.permissions).toContain('backoffice:member.read')

    const changed = await requestAs(staff, 'backoffice', 'PATCH', path)
      .send({
        permissions: [
          'backoffice:member.read',
          'backoffice:member.invite',
        ],
      })
      .expect(200)
    const read = await requestAs(staff, 'backoffice', 'GET', path).expect(200)
    const listed = await requestAs(staff, 'backoffice', 'GET', 'roles')
      .query({
        search: `=${created.body.name}`,
      })
      .expect(200)

    expect(changed.body.permissions).toContain('backoffice:member.invite')
    expect(read.body.permissions).toEqual(changed.body.permissions)
    expect(read.body.can.update.allowed).toBe(true)
    expect(
      listed.body.data.map((role: { role_id: string }) => role.role_id),
    ).toEqual([
      created.body.role_id,
    ])

    await requestAs(staff, 'backoffice', 'DELETE', path).expect(204)
    await requestAs(staff, 'backoffice', 'GET', path).expect(404)
  })
  // turystack:if content_translation

  it('answers a role in the languages it was not written in, once they are translated, and an edit in the one it was', async () => {
    const [source, target] = CONTENT_LOCALES
    const staff = await operator()
    const name = `Atendimento ${randomUUID().slice(0, 8)}`
    const created = await requestAs(staff, 'backoffice', 'POST', 'roles')
      .set('x-locale', source)
      .send({
        name,
        permissions: [
          'backoffice:member.read',
        ],
      })
      .expect(201)
    const path = `roles/${created.body.role_id}`
    const translated = await eventually(
      async () =>
        (
          await requestAs(staff, 'backoffice', 'GET', path)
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

    await requestAs(staff, 'backoffice', 'DELETE', path).expect(204)
  })
  // turystack:end
})
