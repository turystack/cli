// turystack:file-if workspaces
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockWorkspace } from '@/entities/workspace/index.js'

const OTHER_ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS2qG02dwHTRTFRxWLTM'

describe('Workspace', () => {
  it('belongs to its own organization only', () => {
    const workspace = mockWorkspace()

    expect(workspace.belongsTo(workspace.organization_id)).toBe(true)
    expect(workspace.belongsTo(OTHER_ORGANIZATION_ID)).toBe(false)
  })

  it('refuses to delete the default workspace and allows any other', () => {
    expect(() => mockWorkspace().checkIfCanDelete()).not.toThrow()
    expect(() =>
      mockWorkspace({
        is_default: true,
      }).checkIfCanDelete(),
    ).toThrow(iamExceptions.defaultWorkspace)
  })

  it('tells the console whether it can be deleted, and why not', () => {
    expect(mockWorkspace().can).toEqual({
      delete: {
        allowed: true,
        reason: null,
      },
    })
    expect(
      mockWorkspace({
        is_default: true,
      }).can,
    ).toEqual({
      delete: {
        allowed: false,
        reason: 'iam.default_workspace',
      },
    })
  })

  it('describes itself with its verdicts', () => {
    expect(mockWorkspace().describe()).toEqual({
      can: {
        delete: {
          allowed: true,
          reason: null,
        },
      },
      is_default: false,
      name: 'Operações',
      slug: 'operacoes',
      workspace_id: 'wks_00UTbSSHa02u9JdR1lZSjsKO',
    })
  })
})
