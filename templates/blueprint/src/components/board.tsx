import { Suspense } from 'react'

import { BoardView } from '@/components/board-view'
import { PageToolbar } from '@/components/page-toolbar'
import { formatDate, readBoard, summarize, taskViews } from '@/lib/board'

/** O board: lê `.board/tasks/` e entrega à tela as tasks já resolvidas. */
export function Board() {
  const board = readBoard()
  const { active, done, percent, updated } = summarize(board)

  return (
    <>
      <PageToolbar title="Board">
        <span className="docs-board docs-board__progress">
          <span className="docs-board__progress-label">
            <strong>
              {done} of {active}
            </strong>{' '}
            done
          </span>
          <span
            aria-label="Tasks done"
            aria-valuemax={100}
            aria-valuemin={0}
            aria-valuenow={percent}
            className="docs-board__bar"
            role="progressbar"
          >
            <span
              style={{
                width: `${percent}%`,
              }}
            />
          </span>
          <span className="docs-board__percent">{percent}%</span>
        </span>
        {updated ? (
          <span className="blueprint-toolbar__note">
            Updated {formatDate(updated)}
          </span>
        ) : null}
      </PageToolbar>

      {board.problems.length > 0 ? (
        <ul
          className="docs-board docs-board__problems"
          role="alert"
        >
          {board.problems.map(({ file, message }) => (
            <li key={file}>
              <code>{file}</code> {message}
            </li>
          ))}
        </ul>
      ) : null}

      <Suspense>
        <BoardView tasks={taskViews(board)} />
      </Suspense>
    </>
  )
}
