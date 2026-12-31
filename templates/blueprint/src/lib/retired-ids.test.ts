import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { resolveRetiredIds, retiredEntries } from '@/lib/retired-ids'

const PAGES = new Map([
  [
    'IAM-9',
    '/domains/iam/session',
  ],
])

function hrefOf(id: string) {
  return PAGES.get(id)
}

describe('the retired ids', () => {
  it('takes a retired id to the page of its replacement', () => {
    expect(
      resolveRetiredIds(
        [
          {
            id: 'IAM-3',
            replacedBy: [
              'IAM-9',
            ],
          },
        ],
        hrefOf,
      ).get('IAM-3'),
    ).toEqual({
      href: '/domains/iam/session',
      retired: true,
    })
  })

  it('follows the chain when the replacement was retired too', () => {
    const resolved = resolveRetiredIds(
      [
        {
          id: 'IAM-1',
          replacedBy: [
            'IAM-3',
          ],
        },
        {
          id: 'IAM-3',
          replacedBy: [
            'IAM-9',
          ],
        },
      ],
      hrefOf,
    )

    expect(resolved.get('IAM-1')?.href).toBe('/domains/iam/session')
  })

  it('leads nowhere without a replacement or when the chain loops', () => {
    const resolved = resolveRetiredIds(
      [
        {
          id: 'IAM-1',
        },
        {
          id: 'IAM-4',
          replacedBy: [
            'IAM-5',
          ],
        },
        {
          id: 'IAM-5',
          replacedBy: [
            'IAM-4',
          ],
        },
      ],
      hrefOf,
    )

    expect(
      [
        ...resolved.values(),
      ].map((entry) => entry.href),
    ).toEqual([
      undefined,
      undefined,
      undefined,
    ])
  })

  it('leaves out an id that a page still declares', () => {
    expect(
      resolveRetiredIds(
        [
          {
            id: 'IAM-9',
          },
        ],
        hrefOf,
      ).size,
    ).toBe(0)
  })
})

describe('the registry of retired ids', () => {
  const directory = mkdtempSync(join(tmpdir(), 'retired-ids-'))
  const file = join(directory, 'ids-retired.json')

  afterEach(() => {
    rmSync(file, {
      force: true,
    })
  })

  it('has no retired id when the file is missing', () => {
    expect(retiredEntries(file)).toEqual([])
  })

  it('reads the ids of the file, and none when the list is not a list', () => {
    writeFileSync(
      file,
      JSON.stringify({
        ids: [
          {
            id: 'IAM-1',
          },
        ],
      }),
    )
    expect(retiredEntries(file)).toEqual([
      {
        id: 'IAM-1',
      },
    ])

    writeFileSync(file, '{}')
    expect(retiredEntries(file)).toEqual([])
  })
})
