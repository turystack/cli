import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { writeFiles } from '../../../workspace/fs.js'
import { ANSWERS_FILE, answersFileOf } from '../../create/questions/file.js'
import type { Answers } from '../../create/questions/types.js'
import { parseAddAudienceArgs } from './args.js'
import {
  AddAudiencePromptCancelledError,
  completeAddAudienceOptions,
} from './prompts.js'

const CANCEL = Symbol('cancel')

const prompts = vi.hoisted(() => ({
  answers: [] as unknown[],
  asked: [] as string[],
}))

vi.mock('@clack/prompts', () => {
  const answer = (options: { initialValue?: unknown; message: string }) => {
    prompts.asked.push(options.message.split('\n')[0] ?? '')

    return Promise.resolve(
      prompts.answers.length > 0
        ? prompts.answers.shift()
        : options.initialValue,
    )
  }

  return {
    cancel: vi.fn(),
    confirm: vi.fn(answer),
    intro: vi.fn(),
    isCancel: (value: unknown) => typeof value === 'symbol',
    note: vi.fn(),
    select: vi.fn(answer),
    text: vi.fn(answer),
  }
})

async function repository(answers: Partial<Answers> = {}): Promise<string> {
  const root = await mkdtemp(resolve(tmpdir(), 'turystack-audience-prompts-'))

  await writeFiles(root, {
    [ANSWERS_FILE]: answersFileOf(answers),
    'pnpm-workspace.yaml': "packages:\n  - 'apps/*'\n",
  })

  return root
}

async function complete(flags: string[], answers?: Partial<Answers>) {
  return completeAddAudienceOptions(
    parseAddAudienceArgs([
      'add',
      'audience',
      ...flags,
    ]),
    await repository(answers),
  )
}

beforeEach(() => {
  prompts.answers = []
  prompts.asked = []
})

describe('completeAddAudienceOptions', () => {
  it('asks what the app is, whether it opens signed out and who uses it', async () => {
    const { detail } = await complete([
      'checkout',
    ])

    expect(prompts.asked).toEqual([
      'O app "checkout" é SPA ou App?',
      'O app "checkout" é privado ou público?',
      'Quem usa o app "checkout"?',
      'Criar este app?',
    ])
    expect(detail).toEqual({
      access: 'public',
      people: 'customer',
      platform: 'web',
    })
  })

  it('asks in the language create was answered in', async () => {
    await complete([], {
      conversation_locale: 'en',
    }).catch(() => undefined)

    expect(prompts.asked[0]).toBe('What is the app called?')
  })

  it('asks only what no flag answered', async () => {
    await complete([
      'partner',
      '--platform',
      'web',
      '--access',
      'public',
    ])

    expect(prompts.asked).toEqual([
      'Quem usa o app "partner"?',
      'Criar este app?',
    ])
  })

  it('takes the recommended with --yes: a private site, whatever the name suggests', async () => {
    const { detail } = await complete([
      'checkout',
      '--yes',
    ])

    expect(prompts.asked).toEqual([])
    expect(detail).toEqual({
      access: 'private',
      people: 'customer',
      platform: 'web',
    })
  })

  it('refuses people the app cannot have', async () => {
    await expect(
      complete([
        'customer',
        '--yes',
        '--people',
        'team',
      ]),
    ).rejects.toThrow('Neste repositório, quem usa um app é: customer.')
  })

  it('adds a people’s app where the data belongs to the person, and refuses a company’s team there', async () => {
    const { detail } = await complete(
      [
        'shop',
        '--yes',
      ],
      {
        tenancy: 'users',
      },
    )

    expect(detail.people).toBe('customer')
    await expect(
      complete(
        [
          'shop',
          '--yes',
          '--people',
          'team',
        ],
        {
          tenancy: 'users',
        },
      ),
    ).rejects.toThrow(
      'Neste repositório, quem usa um app é: customer, platform.',
    )
  })

  it.each([
    [
      'a question',
      [
        CANCEL,
      ],
    ],
    [
      'the confirmation',
      [
        'web',
        'private',
        'team',
        false,
      ],
    ],
  ])('stops when %s is turned down', async (_, answers) => {
    prompts.answers = answers

    await expect(
      complete([
        'partner',
      ]),
    ).rejects.toBeInstanceOf(AddAudiencePromptCancelledError)
  })
})
