import { describe, expect, it } from 'vitest'

import { parseCreateArgs } from './args.js'

describe('parseCreateArgs', () => {
  it('reads the repository name from the positional', () => {
    expect(
      parseCreateArgs([
        'create',
        'acme',
      ]).given.name,
    ).toBe('acme')
  })

  it('leaves the name undefined so the prompt can ask for it', () => {
    expect(
      parseCreateArgs([
        'create',
      ]).given.name,
    ).toBeUndefined()
  })

  it('does not mistake a flag for the name', () => {
    expect(
      parseCreateArgs([
        'create',
        '--yes',
      ]).given.name,
    ).toBeUndefined()
  })

  it('installs by default, because a repository that cannot run is not created', () => {
    expect(
      parseCreateArgs([
        'create',
        'acme',
      ]).given.install,
    ).toBeUndefined()
  })

  it('honours --skip-install', () => {
    expect(
      parseCreateArgs([
        'create',
        'acme',
        '--skip-install',
      ]).given.install,
    ).toBe('no')
  })

  it('leaves skills undecided unless --no-skills is passed', () => {
    expect(
      parseCreateArgs([
        'create',
        'acme',
      ]).given.skills,
    ).toBeUndefined()
    expect(
      parseCreateArgs([
        'create',
        'acme',
        '--no-skills',
      ]).given.skills,
    ).toEqual([])
  })

  it('reads --local-root', () => {
    expect(
      parseCreateArgs([
        'create',
        'acme',
        '--local-root',
        '/src/turystack',
      ]).localRoot,
    ).toBe('/src/turystack')
  })

  it('refuses --local-root with no value instead of swallowing the next flag', () => {
    expect(() =>
      parseCreateArgs([
        'create',
        'acme',
        '--local-root',
        '--yes',
      ]),
    ).toThrow(/requires a value/u)
  })

  /**
   * No flag is not the same as `--locales pt-br`: the interactive mode asks, and
   * only `--yes` falls back to Portuguese.
   */
  it('leaves the locales to be asked when no --locales is given', () => {
    expect(
      parseCreateArgs([
        'create',
        'acme',
      ]).given.locales,
    ).toBeUndefined()
  })

  it('reads --locales, the first one being the base', () => {
    expect(
      parseCreateArgs([
        'create',
        'acme',
        '--locales',
        'pt-br,en',
      ]).given.locales,
    ).toEqual([
      'pt-br',
      'en',
    ])
  })

  it('normalizes pt-BR to the pt-br folder', () => {
    expect(
      parseCreateArgs([
        'create',
        'acme',
        '--locales',
        'en,pt-BR',
      ]).given.locales,
    ).toEqual([
      'en',
      'pt-br',
    ])
  })

  it('refuses a locale the CLI has no translations for', () => {
    expect(() =>
      parseCreateArgs([
        'create',
        'acme',
        '--locales',
        'en,nl',
      ]),
    ).toThrow('no translations in this CLI')
  })

  it('leaves WhatsApp undecided unless --whatsapp or --no-whatsapp is passed', () => {
    expect(
      parseCreateArgs([
        'create',
        'acme',
      ]).given.phone_code,
    ).toBeUndefined()
    expect(
      parseCreateArgs([
        'create',
        'acme',
        '--whatsapp',
      ]).given.phone_code,
    ).toBe('before')
    expect(
      parseCreateArgs([
        'create',
        'acme',
        '--no-whatsapp',
      ]).given.phone_code,
    ).toBe('none')
  })

  it('refuses --whatsapp beside --no-whatsapp', () => {
    expect(() =>
      parseCreateArgs([
        'create',
        'acme',
        '--whatsapp',
        '--no-whatsapp',
      ]),
    ).toThrow(/cannot both be given/u)
  })

  it('reads the language of the conversation, however it is spelled', () => {
    expect(
      parseCreateArgs([
        'create',
        '--language',
        'pt-BR',
      ]).given.conversation_locale,
    ).toBe('pt-br')
    expect(() =>
      parseCreateArgs([
        'create',
        '--language',
        'nl',
      ]),
    ).toThrow('--language takes one of')
  })

  it('reads the answers file', () => {
    expect(
      parseCreateArgs([
        'create',
        '--answers',
        'acme.json',
      ]).answersFile,
    ).toBe('acme.json')
  })
})
