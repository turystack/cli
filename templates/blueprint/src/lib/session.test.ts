import { describe, expect, it } from 'vitest'

import { safeNextPath } from './session'

/** O `next` como a página o recebe: já decodificado do endereço. */
function nextOf(query: string): string | null {
  return new URLSearchParams(query).get('next')
}

describe('safeNextPath', () => {
  it.each([
    '/',
    '/domains/iam/user',
    '/board?task=T-7&owner=Ana#T-7',
    '/search?q=https://evil.example/',
  ])('keeps the internal path %s', (path) => {
    expect(safeNextPath(path)).toBe(path)
  })

  it.each([
    'next=https://evil.example/',
    'next=javascript:alert(1)',
    'next=//evil.example',
    'next=///evil.example',
    'next=/%5Cevil.example',
    'next=%5C%5Cevil.example',
    'next=/%09/evil.example',
    'next=%09//evil.example',
    'next=/%0A/evil.example',
    'next=/%0D/evil.example',
    'next=/%09%5Cevil.example',
    'next=%20//evil.example',
    'next=%20https://evil.example',
    'next=//user@evil.example',
    'next=@evil.example',
    'next=/.//evil.example',
    'next=/x/..//evil.example',
    'next=//',
    'next=',
    'next=domains',
  ])('sends %s to the home', (query) => {
    expect(safeNextPath(nextOf(query))).toBe('/')
  })

  it('sends a missing or repeated next to the home', () => {
    expect(safeNextPath(undefined)).toBe('/')
    expect(
      safeNextPath([
        '/board',
        '/design',
      ]),
    ).toBe('/')
  })

  it('never answers a path the browser takes to another site', () => {
    const pieces = [
      '/',
      '\\',
      '\t',
      '\n',
      '\r',
      ' ',
      '.',
      '..',
      '@',
      'evil.example',
    ]
    const origin = 'https://blueprint.example'
    for (const a of pieces) {
      for (const b of pieces) {
        for (const c of pieces) {
          for (const d of pieces) {
            const path = safeNextPath(`/${a}${b}${c}${d}`)
            expect(new URL(path, origin).origin).toBe(origin)
          }
        }
      }
    }
  })
})
