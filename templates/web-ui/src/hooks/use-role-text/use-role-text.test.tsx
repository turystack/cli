// turystack:file-if !localized_content
import { describe, expect, it } from 'vitest'

import { renderHookWithProviders } from '@turystack/react-testing'

import { useRoleText } from '@/hooks/use-role-text/use-role-text.js'
import { SHIPPED_ROLE_KEYS } from '@/support/shipped-roles/shipped-roles.constants.js'
import { messages } from '@/support/test/messages.js'

const shipped = messages.iam.shippedRoles

describe('useRoleText', () => {
  it('says every shipped role in the reader’s language, whatever the API sent', () => {
    const { result } = renderHookWithProviders(() => useRoleText())

    for (const key of SHIPPED_ROLE_KEYS) {
      const role = {
        description: 'Stored once, in English.',
        key,
        name: 'Stored',
      }

      expect(result.current.nameOf(role)).toBe(shipped[key].name)
      expect(result.current.descriptionOf(role)).toBe(shipped[key].description)
    }
  })

  it('shows a role somebody wrote as it was written', () => {
    const { result } = renderHookWithProviders(() => useRoleText())
    const role = {
      description: null,
      key: 'equipe-financeira',
      name: 'Equipe Financeira',
    }

    expect(result.current.nameOf(role)).toBe('Equipe Financeira')
    expect(result.current.descriptionOf(role)).toBeNull()
  })

  it('finds a shipped role by the words the reader sees, as the API reads the term', () => {
    const { result } = renderHookWithProviders(() => useRoleText())
    const { shippedKeysMatching } = result.current

    for (const key of SHIPPED_ROLE_KEYS) {
      const name = shipped[key].name

      expect(shippedKeysMatching(name.slice(1, -1).toUpperCase())).toContain(key)
      expect(shippedKeysMatching(`${name.slice(0, 3)}*`)).toContain(key)
      expect(shippedKeysMatching(`=${name}`)).toEqual([
        key,
      ])
      expect(shippedKeysMatching(`=${name.slice(1)}`)).not.toContain(key)
    }
  })

  it('ignores the accents and answers nothing for a blank or unmatched term', () => {
    const { result } = renderHookWithProviders(() => useRoleText())
    const { shippedKeysMatching } = result.current
    for (const key of SHIPPED_ROLE_KEYS) {
      const plain = shipped[key].name
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')

      expect(shippedKeysMatching(plain)).toContain(key)
    }

    expect(shippedKeysMatching(undefined)).toEqual([])
    expect(shippedKeysMatching('   ')).toEqual([])
    expect(shippedKeysMatching('zzzz')).toEqual([])
  })
})
