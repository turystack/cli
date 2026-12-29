import { describe, expect, it } from 'vitest'

import { membersSearchOf, rolesSearchOf } from './team.search'

describe('the address of the team’s page', () => {
  it('gives the people and the invitations their list, and nothing of a role', () => {
    expect(
      membersSearchOf({
        invitation: 'new',
        mode: 'edit',
        role: 'rol_00UTbRs5p02uEFy1uVYxgJBg',
        search: 'ana',
        tab: 'pending',
      }),
    ).toEqual({
      invitation: 'new',
      search: 'ana',
      tab: 'pending',
    })
  })

  it('gives the roles their list, and nothing of a member', () => {
    expect(
      rolesSearchOf({
        member: 'mbr_00UTbSh8c02zGukyWpYAXf5E',
        role: 'new',
        search: 'suporte',
        tab: 'roles',
      }),
    ).toEqual({
      role: 'new',
      search: 'suporte',
      tab: 'roles',
    })
  })

  it('opens each list on no tab when the address names the other’s', () => {
    expect(
      membersSearchOf({
        tab: 'roles',
      }).tab,
    ).toBeUndefined()
    expect(
      rolesSearchOf({
        tab: 'pending',
      }).tab,
    ).toBeUndefined()
  })
})
