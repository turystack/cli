import {
  type CursorPagination,
  fromSearchParameters,
  type PagePagination,
  type QueryShape,
  type QueryValue,
  sortToQuery,
  toSearchParameters,
} from '@turystack/query-dsl'
import type { PaginationProps } from '@turystack/react-ui'

/**
 * A list's search as the address keeps it: the canonical wire of the list's
 * query, flat text — what the router reads and writes and what goes
 * down whole to the list.
 */
export type ListSearch = Record<string, string | undefined>

/** A list's pagination as its query reads it: a page, or a cursor each way. */
export type ListPagination = PagePagination | Required<CursorPagination>

/** The meta a paginated answer carries, in the mode the API answered. */
export type ListMeta =
  | {
      limit: number
      mode: 'page'
      page: number
      total_items: number
      total_pages: number
    }
  | {
      has_more?: boolean
      limit: number
      mode: 'cursor'
      next_cursor?: string
      previous_cursor?: string
    }

function wireOf(search: Record<string, unknown>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(search).filter(
      (
        entry,
      ): entry is [
        string,
        string,
      ] => typeof entry[1] === 'string',
    ),
  )
}

/** What a search box writes into the address: the term typed, or nothing for a blank box. */
export function searchTermOf(term: string | null): string | undefined {
  const text = term ?? ''
  const blank = text.trim() === ''

  return blank ? undefined : text
}

/**
 * The address's search parsed with the API's own rules, written back as the
 * one URL that state has: defaults dropped, unknown keys gone. A value the API
 * would refuse throws, and the route's boundary says so.
 */
export function readListSearch<S extends QueryShape>(
  shape: S,
  raw: Record<string, unknown>,
): ListSearch {
  return Object.fromEntries(
    toSearchParameters(shape, fromSearchParameters(shape, wireOf(raw))),
  )
}

/**
 * The same list with one part of its query replaced — the rest as it was —
 * written with the codec, never a grammar of its own.
 */
export function changedSearch<S extends QueryShape>(
  shape: S,
  search: ListSearch,
  change: Partial<QueryValue<S>>,
): ListSearch {
  return Object.fromEntries(
    toSearchParameters(shape, {
      ...fromSearchParameters(shape, wireOf(search)),
      ...change,
    }),
  )
}

/** The page sizes a pager may offer, before the list's own limit cuts them. */
const PAGE_SIZES = [
  10,
  20,
  50,
  100,
]

/**
 * The page sizes the list's query accepts — read with the codec itself, so a
 * pager never offers a size the address would refuse (above the route's
 * `maxLimit`).
 */
export function pageSizesOf<S extends QueryShape>(shape: S): number[] {
  return PAGE_SIZES.filter((size) => {
    try {
      fromSearchParameters(shape, {
        limit: String(size),
      })

      return true
    } catch {
      return false
    }
  })
}

/**
 * The table's pager for the page the API answered, in the mode it answered:
 * a page number and a total, or a cursor each way, offering only the page
 * sizes the list accepts. Moving hands the next pagination up, to be written
 * into the address.
 */
export function pagerOf(
  meta: ListMeta,
  onChange: (pagination: ListPagination) => void,
  pageSizes: number[] = PAGE_SIZES,
): PaginationProps {
  if (meta.mode === 'page') {
    return {
      mode: 'offset',
      onPageChange: (page) =>
        onChange({
          limit: meta.limit,
          mode: 'page',
          page,
        }),
      onRowsPerPageChange: (limit) =>
        onChange({
          limit,
          mode: 'page',
          page: 1,
        }),
      page: meta.page,
      rowsPerPage: meta.limit,
      rowsPerPageOptions: pageSizes,
      total: meta.total_items,
    }
  }

  return {
    hasNextPage: meta.next_cursor !== undefined,
    hasPreviousPage: meta.previous_cursor !== undefined,
    mode: 'cursor',
    onNextPage: () =>
      meta.next_cursor === undefined
        ? undefined
        : onChange({
            cursor: {
              direction: 'next',
              value: meta.next_cursor,
            },
            limit: meta.limit,
            mode: 'cursor',
          }),
    onPreviousPage: () =>
      meta.previous_cursor === undefined
        ? undefined
        : onChange({
            cursor: {
              direction: 'previous',
              value: meta.previous_cursor,
            },
            limit: meta.limit,
            mode: 'cursor',
          }),
    // Another page size starts the list over, from its first page.
    onRowsPerPageChange: (limit) =>
      onChange({
        limit,
        mode: 'page',
        page: 1,
      }),
    rowsPerPage: meta.limit,
    rowsPerPageOptions: pageSizes,
  }
}

/** The same order turned around: `name` ↔ `-name`. */
function reverseOf(sort: string): string {
  const descending = sort.startsWith('-')

  return descending ? sort.slice(1) : `-${sort}`
}

/** What react-ui's `Table` takes to sort a list by its header: the order shown, and the change asked. */
export type TableSort = {
  onSortChange: (sort?: string) => void
  sort: string | undefined
}

/**
 * The table's sort for the list in the address: the order the
 * query reads — its default when the address names none — in the wire the
 * API parses (`name`, `-created_at`), which is the spelling react-ui's
 * `Table` takes too. A header click hands the next order up, read with the
 * codec — so a column the list's `SortSchema` does not allow throws, as the
 * API would refuse it — and back on the first page. The click that would
 * clear the order goes back to the default; on the default itself it turns
 * the column around, so every sortable column reaches both directions.
 */
export function tableSortOf<S extends QueryShape>(
  shape: S,
  search: ListSearch,
  onSearchChange: (search: ListSearch) => void,
): TableSort {
  const current = fromSearchParameters(shape, wireOf(search)) as {
    sort?: Parameters<typeof sortToQuery>[0]
  }
  const shown =
    current.sort && current.sort.length > 0
      ? sortToQuery(current.sort)
      : undefined

  function onSortChange(next?: string) {
    const reversed = shown === undefined ? undefined : reverseOf(shown)
    const asked = next ?? (search.sort === undefined ? reversed : undefined)
    const parsed = fromSearchParameters(shape, {
      ...(asked === undefined
        ? {}
        : {
            sort: asked,
          }),
    }) as Partial<QueryValue<S>>

    onSearchChange({
      ...changedSearch(shape, search, {
        sort: parsed.sort,
      } as Partial<QueryValue<S>>),
      page: undefined,
    })
  }

  return {
    onSortChange,
    sort: shown,
  }
}
