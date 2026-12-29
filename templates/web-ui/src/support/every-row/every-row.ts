// The most rows the API answers in one page.
const LARGEST_PAGE = 50

type PageParameters = {
  limit: number
  next_cursor?: string
  page?: number
}

type Page<Row> = {
  data: Row[]
  meta:
    | {
        has_more: boolean
        mode: 'cursor'
        next_cursor?: string | null
      }
    | {
        mode: 'page'
        page: number
        total_pages: number
      }
}

function nextPage(meta: Page<unknown>['meta']): PageParameters | undefined {
  if (meta.mode === 'page') {
    return meta.page < meta.total_pages
      ? {
          limit: LARGEST_PAGE,
          page: meta.page + 1,
        }
      : undefined
  }

  return meta.has_more && meta.next_cursor
    ? {
        limit: LARGEST_PAGE,
        next_cursor: meta.next_cursor,
      }
    : undefined
}

/** A picker offers every row, so it reads page after page until the last. */
export async function everyRow<Row>(
  read: (parameters: PageParameters) => Promise<Page<Row>>,
): Promise<Row[]> {
  const rows: Row[] = []
  let parameters: PageParameters | undefined = {
    limit: LARGEST_PAGE,
  }

  while (parameters) {
    const page: Page<Row> = await read(parameters)

    rows.push(...page.data)
    parameters = nextPage(page.meta)
  }

  return rows
}
