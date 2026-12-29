import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { beforeEach, describe, expect, it, vi } from 'vitest'

type Choice = {
  disabled?: boolean
  hint?: string
  label: string
  value: string
}

type Asked = {
  initial?: unknown
  message: string
  options?: Choice[]
}

const CANCEL = Symbol('cancel')

const prompts = vi.hoisted(() => ({
  asked: [] as Asked[],
  confirmed: true,
  notes: [] as string[],
  /** What to answer, by the start of the question; Enter otherwise. */
  replies: {} as Record<string, unknown>,
}))

function reply(asked: Asked, enter: unknown): Promise<unknown> {
  prompts.asked.push(asked)

  const key = Object.keys(prompts.replies).find((start) =>
    asked.message.startsWith(start),
  )

  return Promise.resolve(key === undefined ? enter : prompts.replies[key])
}

vi.mock('@clack/prompts', () => ({
  cancel: vi.fn(),
  confirm: vi.fn(() => Promise.resolve(prompts.confirmed)),
  intro: vi.fn(),
  isCancel: (value: unknown) => value === CANCEL,
  log: {
    message: (message: string) => prompts.notes.push(message),
    step: vi.fn(),
  },
  multiselect: vi.fn(
    (options: {
      initialValues: string[]
      message: string
      options: Choice[]
    }) =>
      reply(
        {
          initial: options.initialValues,
          message: options.message,
          options: options.options,
        },
        options.initialValues,
      ),
  ),
  note: (message: string) => prompts.notes.push(message),
  select: vi.fn(
    (options: { initialValue: string; message: string; options: Choice[] }) =>
      reply(
        {
          initial: options.initialValue,
          message: options.message,
          options: options.options,
        },
        options.initialValue,
      ),
  ),
  text: vi.fn((options: { defaultValue?: string; message: string }) =>
    reply(
      {
        message: options.message,
      },
      options.defaultValue ?? '',
    ),
  ),
}))

const { completeCreateOptions } = await import('./prompts.js')
const { completeAnswers } = await import('./questions/answers.js')

function ask(given = {}) {
  return completeCreateOptions(
    {
      given,
      yes: false,
    },
    '/work',
  )
}

function asked(start: string): Asked | undefined {
  return prompts.asked.find(({ message }) => message.startsWith(start))
}

beforeEach(() => {
  prompts.asked = []
  prompts.confirmed = true
  prompts.notes = []
  prompts.replies = {}
})

describe('create with a person', () => {
  it('asks everything, and Enter from start to end answers the recommended', async () => {
    const { answers } = await ask()

    expect(answers).toEqual(completeAnswers({}))
    expect(prompts.asked).toHaveLength(Object.keys(answers).length)
  })

  it('offers the recommended first in every list', async () => {
    await ask()

    for (const { initial, message, options } of prompts.asked) {
      const recommended = [
        initial,
      ].flat()

      if (options && recommended.length > 0 && initial !== undefined) {
        expect(
          options.slice(0, recommended.length).map(({ value }) => value),
          message,
        ).toEqual(expect.arrayContaining(recommended))
      }
    }
  })

  it('goes on in the language picked first', async () => {
    prompts.replies = {
      'Em qual idioma quer seguir?': 'en',
    }

    const { answers } = await ask()

    expect(answers.locales).toEqual([
      'en',
    ])
    expect(prompts.asked[1]?.message).not.toContain('Nome do repositório')
  })

  it('skips what a flag already answered', async () => {
    await ask({
      name: 'acme',
      skills: [],
    })

    expect(asked('Nome do repositório')).toBeUndefined()
    expect(asked('Instalar as skills')).toBeUndefined()
  })

  it('shows an option that cannot be picked, with the reason', async () => {
    await ask()

    const byWhatsApp = asked('Como a pessoa entra?')?.options?.find(
      ({ value }) => value === 'phone_code',
    )

    expect(byWhatsApp).toMatchObject({
      disabled: true,
      hint: 'Precisa do celular confirmado por WhatsApp.',
    })
  })

  it('says which channel is always on instead of offering it', async () => {
    await ask()

    const channels = asked('Por onde avisar a pessoa?')

    expect(channels?.message).toContain('Sempre ligado: E-mail')
    expect(channels?.options?.map(({ value }) => value)).not.toContain('email')
  })

  it('types a list, then asks what each app is, whether it opens signed out and who uses it', async () => {
    prompts.replies = {
      'O app "reports" é privado ou público?': 'public',
      'O app "reports" é SPA ou App?': 'native',
      'Quais apps? Nomes': 'reports, scheduler',
      'Quem usa o app "reports"?': 'platform',
      'Tem outros apps?': [
        'type',
      ],
    }

    const { answers } = await ask()

    expect(answers.other_apps).toEqual([
      'reports',
      'scheduler',
    ])
    expect(answers.app_details).toEqual({
      reports: {
        access: 'public',
        people: 'platform',
        platform: 'native',
      },
      scheduler: {
        access: 'private',
        people: 'team',
        platform: 'web',
      },
    })
  })

  it('goes back to the recommended when a typed value is left empty', async () => {
    prompts.replies = {
      'Cor principal': 'type',
    }

    const { answers } = await ask()

    expect(answers.color).toBe('#14161B')
  })

  it('leaves the company out of a project of people', async () => {
    prompts.replies = {
      'De quem são os dados?': 'users',
    }

    const { answers } = await ask()

    expect(answers.apps).toEqual([
      'backoffice',
      'customer',
    ])
    expect(asked('Como uma empresa entra')).toBeUndefined()
  })

  it('creates nothing when the person cancels in the middle or at the end', async () => {
    prompts.replies = {
      'Cor principal': CANCEL,
    }
    await expect(ask()).rejects.toThrow('Operation cancelled')

    prompts.replies = {}
    prompts.confirmed = false
    await expect(ask()).rejects.toThrow('Operation cancelled')
  })

  it('names in the summary what is not generated yet', async () => {
    await ask({
      apps: [
        'console',
      ],
    })

    const notes = prompts.notes.join('\n')

    expect(notes).toContain('· Quais apps o produto tem?')
    expect(notes).not.toContain('· Como a pessoa entra?')
  })
})

describe('create without a person', () => {
  it('needs a name, and answers the rest with the recommended', async () => {
    await expect(
      completeCreateOptions(
        {
          given: {},
          yes: true,
        },
        '/work',
      ),
    ).rejects.toThrow('require a repository name')

    const { answers } = await completeCreateOptions(
      {
        given: {
          name: 'acme',
        },
        yes: true,
      },
      '/work',
    )

    expect(answers).toEqual(completeAnswers({}))
    expect(prompts.asked).toEqual([])
  })

  it('reads the answers file, and a flag wins over it', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'turystack-answers-'))

    await writeFile(
      join(directory, 'acme.json'),
      JSON.stringify({
        name: 'other',
        region: 'sa-east-1',
      }),
    )

    const { answers } = await completeCreateOptions(
      {
        answersFile: 'acme.json',
        given: {
          name: 'acme',
        },
        yes: false,
      },
      directory,
    )

    await rm(directory, {
      recursive: true,
    })

    expect(answers).toMatchObject({
      name: 'acme',
      region: 'sa-east-1',
    })
  })

  it('refuses answers that cannot be built together, in the language asked', async () => {
    await expect(
      completeCreateOptions(
        {
          given: {
            email_code: 'none',
            name: 'acme',
          },
          yes: true,
        },
        '/work',
      ),
    ).rejects.toThrow('Com senha, algum contato precisa ser confirmado')
  })
})
