import { describe, expect, it, vi } from 'vitest'

import { PaginationSchema, SortSchema } from '@turystack/query-dsl'

import {
  changedSearch,
  pagerOf,
  pageSizesOf,
  readListSearch,
  searchTermOf,
  tableSortOf,
} from '@/support/list-search/list-search.js'

const shape = {
  pagination: PaginationSchema({
    maxLimit: 50,
  }),
  sort: SortSchema(
    [
      'created_at',
    ],
    {
      default: [
        {
          direction: 'asc',
          field: 'created_at',
        },
      ],
    },
  ),
}

describe('searchTermOf', () => {
  it('writes the term typed, and nothing for a blank or a cleared box', () => {
    expect(searchTermOf('ribeiro')).toBe('ribeiro')
    expect(searchTermOf('   ')).toBeUndefined()
    expect(searchTermOf(null)).toBeUndefined()
  })
})

describe('readListSearch', () => {
  it('keeps the canonical wire: defaults dropped, unknown keys gone', () => {
    expect(
      readListSearch(shape, {
        page: '1',
        sort: 'created_at',
        stray: 'x',
      }),
    ).toEqual({})
    expect(
      readListSearch(shape, {
        page: '3',
      }),
    ).toEqual({
      page: '3',
    })
  })

  it('refuses what the API would refuse', () => {
    expect(() =>
      readListSearch(shape, {
        limit: '500',
      }),
    ).toThrow()
  })
})

describe('changedSearch', () => {
  it('replaces one part and keeps the rest', () => {
    expect(
      changedSearch(
        shape,
        {
          sort: '-created_at',
        },
        {
          pagination: {
            limit: 20,
            mode: 'page',
            page: 2,
          },
        },
      ),
    ).toEqual({
      limit: '20',
      page: '2',
      sort: '-created_at',
    })
  })
})

describe('pageSizesOf', () => {
  // Roadmap 33 item 14: a size above the route's maxLimit broke the address.
  it('offers only the page sizes the list accepts', () => {
    expect(pageSizesOf(shape)).toEqual([
      10,
      20,
      50,
    ])
    expect(
      pagerOf(
        {
          limit: 10,
          mode: 'page',
          page: 1,
          total_items: 35,
          total_pages: 4,
        },
        vi.fn(),
        pageSizesOf(shape),
      ),
    ).toMatchObject({
      rowsPerPageOptions: [
        10,
        20,
        50,
      ],
    })
  })
})

describe('pagerOf', () => {
  it('pages by number when the API answered pages', () => {
    const onChange = vi.fn()
    const pager = pagerOf(
      {
        limit: 10,
        mode: 'page',
        page: 2,
        total_items: 35,
        total_pages: 4,
      },
      onChange,
    )

    expect(pager).toMatchObject({
      mode: 'offset',
      page: 2,
      rowsPerPage: 10,
      total: 35,
    })

    if (pager.mode === 'offset') {
      pager.onPageChange(3)
    }

    expect(onChange).toHaveBeenCalledWith({
      limit: 10,
      mode: 'page',
      page: 3,
    })
  })

  it('moves by cursor when the API answered cursors', () => {
    const onChange = vi.fn()
    const pager = pagerOf(
      {
        has_more: true,
        limit: 10,
        mode: 'cursor',
        next_cursor: 'abc',
      },
      onChange,
    )

    expect(pager).toMatchObject({
      hasNextPage: true,
      hasPreviousPage: false,
      mode: 'cursor',
    })

    if (pager.mode === 'cursor') {
      pager.onNextPage?.()
    }

    expect(onChange).toHaveBeenCalledWith({
      cursor: {
        direction: 'next',
        value: 'abc',
      },
      limit: 10,
      mode: 'cursor',
    })
  })

  it('starts the list over from its first page when the page size changes, in either mode', () => {
    const onChange = vi.fn()

    for (const meta of [
      {
        limit: 10,
        mode: 'page' as const,
        page: 3,
        total_items: 35,
        total_pages: 4,
      },
      {
        limit: 10,
        mode: 'cursor' as const,
        next_cursor: 'abc',
      },
    ]) {
      const pager = pagerOf(meta, onChange)

      if (pager.mode !== 'load-more') {
        pager.onRowsPerPageChange?.(25)
      }
    }

    expect(onChange.mock.calls).toEqual([
      [
        {
          limit: 25,
          mode: 'page',
          page: 1,
        },
      ],
      [
        {
          limit: 25,
          mode: 'page',
          page: 1,
        },
      ],
    ])
  })

  it('moves back by the previous cursor, and does nothing past either end', () => {
    const onChange = vi.fn()
    const pager = pagerOf(
      {
        limit: 10,
        mode: 'cursor',
        previous_cursor: 'xyz',
      },
      onChange,
    )

    expect(pager).toMatchObject({
      hasNextPage: false,
      hasPreviousPage: true,
    })

    if (pager.mode === 'cursor') {
      pager.onNextPage?.()
      pager.onPreviousPage?.()
    }

    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith({
      cursor: {
        direction: 'previous',
        value: 'xyz',
      },
      limit: 10,
      mode: 'cursor',
    })

    const first = pagerOf(
      {
        limit: 10,
        mode: 'cursor',
        next_cursor: 'abc',
      },
      onChange,
    )

    if (first.mode === 'cursor') {
      first.onPreviousPage?.()
    }

    expect(onChange).toHaveBeenCalledTimes(1)
  })
})

describe('tableSortOf', () => {
  const sortable = {
    pagination: PaginationSchema({
      maxLimit: 50,
    }),
    sort: SortSchema(
      [
        'created_at',
        'name',
      ],
      {
        default: [
          {
            direction: 'desc',
            field: 'created_at',
          },
        ],
      },
    ),
  }

  it('shows the default order while the address names none, and the one it names', () => {
    expect(tableSortOf(sortable, {}, vi.fn()).sort).toBe('-created_at')
    expect(
      tableSortOf(
        sortable,
        {
          sort: 'name',
        },
        vi.fn(),
      ).sort,
    ).toBe('name')
  })

  it('writes the column clicked, back on the first page', () => {
    const onSearchChange = vi.fn()

    tableSortOf(
      sortable,
      {
        page: '3',
      },
      onSearchChange,
    ).onSortChange('name')

    expect(onSearchChange).toHaveBeenCalledWith({
      page: undefined,
      sort: 'name',
    })
  })

  it('goes back to the default when the order is cleared, and turns the default column around', () => {
    const cleared = vi.fn()
    const turned = vi.fn()

    tableSortOf(
      sortable,
      {
        sort: '-name',
      },
      cleared,
    ).onSortChange(undefined)
    tableSortOf(sortable, {}, turned).onSortChange(undefined)

    expect(cleared).toHaveBeenCalledWith({
      page: undefined,
    })
    expect(turned).toHaveBeenCalledWith({
      page: undefined,
      sort: 'created_at',
    })
  })

  it('refuses a column the list does not sort by', () => {
    expect(() =>
      tableSortOf(sortable, {}, vi.fn()).onSortChange('email'),
    ).toThrow()
  })
})
