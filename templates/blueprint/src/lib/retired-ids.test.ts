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

describe('os ids retirados', () => {
  it('leva o retirado à página do substituto', () => {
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

  it('segue a cadeia quando o substituto também foi retirado', () => {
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

  it('não leva a lugar nenhum sem substituto, nem quando a cadeia dá a volta', () => {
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

  it('deixa de fora o id que uma página ainda declara', () => {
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

describe('o registro de ids retirados', () => {
  const directory = mkdtempSync(join(tmpdir(), 'retired-ids-'))
  const file = join(directory, 'ids-retired.json')

  afterEach(() => {
    rmSync(file, {
      force: true,
    })
  })

  it('sem o arquivo, não há retirado', () => {
    expect(retiredEntries(file)).toEqual([])
  })

  it('lê os ids do arquivo, e nenhum quando a lista não é uma lista', () => {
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
