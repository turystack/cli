import { randomUUID } from 'node:crypto'

import { describe, expect, it } from 'vitest'
// turystack:if content_translation

import { eventually } from '@turystack/nestjs-testing/e2e'

import { CONTENT_LOCALES } from '__SCOPE__/database'
// turystack:end

import { operator, organizationOf, requestAs, signUp } from '../../support/harness.js'
// turystack:if content_inputs
import { roleTexts } from '../../support/role-texts.js'
// turystack:end

describe('backoffice roles (e2e)', () => {
  it('writes a role for every customer, changes it and withdraws it @backoffice.listRoles:default @backoffice.createRole:default @backoffice.getRole:default @backoffice.updateRole:default @backoffice.deleteRole:default', async () => {
    const staff = await operator()
    const created = await requestAs(staff, 'backoffice', 'POST', 'roles')
      .send({
        kind: 'environment',
        // turystack:if content_inputs
        texts: roleTexts(`Padrão ${randomUUID().slice(0, 8)}`),
        // turystack:else
        name: `Padrão ${randomUUID().slice(0, 8)}`,
        // turystack:end
        permissions: [
          'console:member.read',
        ],
      })
      .expect(201)
    const path = `roles/${created.body.role_id}`

    expect(created.body).toMatchObject({
      kind: 'environment',
      organization: null,
    })
    expect(created.body.permissions).toContain('console:member.read')

    const changed = await requestAs(staff, 'backoffice', 'PATCH', path)
      .send({
        permissions: [
          'console:member.read',
          'console:member.invite',
        ],
      })
      .expect(200)
    const read = await requestAs(staff, 'backoffice', 'GET', path).expect(200)
    const listed = await requestAs(staff, 'backoffice', 'GET', 'roles')
      .query({
        search: `=${created.body.name}`,
      })
      .expect(200)

    expect(changed.body.permissions).toContain('console:member.invite')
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

  it('writes a role for one customer alone', async () => {
    const organizationId = await organizationOf(await signUp())
    const created = await requestAs(
      await operator(),
      'backoffice',
      'POST',
      'roles',
    )
      .send({
        kind: 'organization',
        // turystack:if content_inputs
        texts: roleTexts('Financeiro'),
        // turystack:else
        name: 'Financeiro',
        // turystack:end
        organization_id: organizationId,
        permissions: [
          'console:member.read',
        ],
      })
      .expect(201)

    expect(created.body.organization).toMatchObject({
      organization_id: organizationId,
    })
  })
  // turystack:if content_translation

  it('answers a role in the languages it was not written in, once they are translated, and an edit in the one it was', async () => {
    const [source, target] = CONTENT_LOCALES
    const staff = await operator()
    const name = `Atendimento ${randomUUID().slice(0, 8)}`
    const created = await requestAs(staff, 'backoffice', 'POST', 'roles')
      .set('x-locale', source)
      .send({
        kind: 'environment',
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
