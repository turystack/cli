'use client'

import {
  FlaskConical,
  Image as ImageIcon,
  ListChecks,
  OctagonAlert,
} from 'lucide-react'
import type { MouseEvent } from 'react'

import {
  SearchField,
  Select,
  useAddressFilters,
} from '@/components/address-filters'
import { BoardTaskPanel, STATUS_LABEL } from '@/components/board-task-panel'
import {
  matches,
  STATUSES,
  type TaskView,
  type TouchField,
} from '@/lib/board-task'

const FILTERS = [
  'owner',
  'type',
  'domain',
  'milestone',
] as const

function namesOf(tasks: TaskView[], field: TouchField): string[] {
  return [
    ...new Set(tasks.flatMap(({ touches }) => touches[field])),
  ].sort()
}

function TaskCard({
  onOpen,
  task,
}: {
  onOpen: (id: string) => void
  task: TaskView
}) {
  const { apis, apps, consumers, domains, events, schedules } = task.touches
  const chips = [
    ...apps.map((name) => ({
      kind: '',
      name,
    })),
    ...apis.map((name) => ({
      kind: 'API',
      name,
    })),
    ...domains.map((name) => ({
      kind: 'Domain',
      name,
    })),
    ...[
      {
        found: consumers,
        kind: 'Consumer',
      },
      {
        found: schedules,
        kind: 'Schedule',
      },
      {
        found: events,
        kind: 'Event',
      },
    ]
      .filter(({ found }) => found.length > 0)
      .map(({ kind }) => ({
        kind,
        name: '',
      })),
    ...(task.milestone
      ? [
          {
            kind: 'Milestone',
            name: task.milestone,
          },
        ]
      : []),
  ]
  const tests = task.tests.length
  const partsDone = task.parts.filter(({ status }) => status === 'done').length

  return (
    <li>
      <a
        className="docs-board__card"
        href={`?task=${task.id}`}
        id={task.id}
        onClick={(event: MouseEvent) => {
          const newTab = event.metaKey || event.ctrlKey || event.shiftKey
          if (!newTab) {
            event.preventDefault()
            onOpen(task.id)
          }
        }}
      >
        <span className="docs-board__card-top">
          <code>{task.id}</code>
          <span className="docs-board__owner">{task.owner}</span>
        </span>
        <span className="docs-board__card-title">{task.title}</span>
        {task.blockedBy ? (
          <span className="docs-board__blocked">
            <OctagonAlert
              aria-hidden
              size={14}
              strokeWidth={2}
            />
            {task.blockedBy}
          </span>
        ) : null}
        <span className="docs-board__chips">
          {chips.map(({ kind, name }) => (
            <span
              data-app={kind ? undefined : ''}
              key={`${kind}-${name}`}
            >
              {kind} {name ? <b>{name}</b> : null}
            </span>
          ))}
        </span>
        <span className="docs-board__card-counts">
          {task.parts.length > 0 ? (
            <span>
              <ListChecks
                aria-hidden
                size={13}
                strokeWidth={2}
              />
              {partsDone} of {task.parts.length} parts
            </span>
          ) : null}
          <span>
            <FlaskConical
              aria-hidden
              size={13}
              strokeWidth={2}
            />
            {tests === 0
              ? 'No tests'
              : `${tests} ${tests === 1 ? 'test' : 'tests'}`}
          </span>
          {task.evidence.length > 0 ? (
            <span>
              <ImageIcon
                aria-hidden
                size={13}
                strokeWidth={2}
              />
              {task.evidence.length} evidence
            </span>
          ) : null}
        </span>
      </a>
    </li>
  )
}

/** Os filtros, as colunas e o painel; o que está aberto e filtrado mora no endereço. */
export function BoardView({ tasks }: { tasks: TaskView[] }) {
  const {
    clear,
    filter,
    filtering,
    filters,
    mounted,
    open,
    openId,
    params,
    searchFor,
  } = useAddressFilters(FILTERS, 'task')
  const showSuperseded = params.get('superseded') === '1'
  const openTask = tasks.find(({ id }) => id === openId)
  const found = tasks.filter((task) => matches(task, filters))
  const superseded = found.filter(({ status }) => status === 'superseded')
  const columns = STATUSES.filter(
    (status) => status !== 'superseded' || showSuperseded,
  )
  const visible = found.filter(({ status }) => columns.includes(status))
  const milestones = [
    ...new Set(tasks.flatMap(({ milestone }) => milestone ?? [])),
  ].sort((left, right) => left.localeCompare(right))
  const owners = [
    ...new Set(tasks.map(({ owner }) => owner)),
  ].sort((left, right) => left.localeCompare(right))

  return (
    <>
      <search
        aria-label="Filters"
        className="docs-board docs-board__filters"
      >
        <SearchField
          onChange={searchFor}
          value={filters.search}
        />
        <Select
          label="Owner"
          onChange={(owner) =>
            filter({
              owner,
            })
          }
          value={filters.owner}
        >
          {owners.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </Select>
        <Select
          label="Type"
          onChange={(type) =>
            filter({
              type,
            })
          }
          value={filters.type}
        >
          <optgroup label="App">
            {namesOf(tasks, 'apps').map((name) => (
              <option
                key={name}
                value={`app:${name}`}
              >
                {name}
              </option>
            ))}
          </optgroup>
          <optgroup label="API">
            {namesOf(tasks, 'apis').map((name) => (
              <option
                key={name}
                value={`api:${name}`}
              >
                API {name}
              </option>
            ))}
          </optgroup>
          <optgroup label="Async">
            <option value="consumers">Consumer</option>
            <option value="schedules">Schedule</option>
            <option value="events">Event</option>
          </optgroup>
        </Select>
        <Select
          label="Domain"
          onChange={(domain) =>
            filter({
              domain,
            })
          }
          value={filters.domain}
        >
          {namesOf(tasks, 'domains').map((name) => (
            <option key={name}>{name}</option>
          ))}
        </Select>
        {milestones.length > 0 ? (
          <Select
            label="Milestone"
            onChange={(milestone) =>
              filter({
                milestone,
              })
            }
            value={filters.milestone}
          >
            {milestones.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </Select>
        ) : null}
        {filtering ? (
          <>
            <button
              className="docs-board__clear"
              onClick={clear}
              type="button"
            >
              Clear
            </button>
            <output className="docs-board__found">
              {visible.length} {visible.length === 1 ? 'task' : 'tasks'}
            </output>
          </>
        ) : null}
        <button
          aria-pressed={showSuperseded}
          className="docs-board__toggle"
          onClick={() =>
            filter({
              superseded: showSuperseded ? null : '1',
            })
          }
          type="button"
        >
          Superseded <span>{superseded.length}</span>
        </button>
      </search>

      {visible.length === 0 ? (
        <div className="blueprint-screen__body docs-board docs-board__empty">
          <p>{tasks.length === 0 ? 'No tasks yet.' : 'No tasks found.'}</p>
        </div>
      ) : (
        <div className="blueprint-screen__body docs-board docs-board__kanban">
          {columns.map((status) => {
            const columnTasks = visible.filter((task) => task.status === status)
            return (
              <section
                aria-labelledby={`status-${status}`}
                className="docs-board__column"
                data-status={status}
                key={status}
              >
                <h2
                  className="docs-board__column-title"
                  id={`status-${status}`}
                >
                  <span
                    aria-hidden
                    className="docs-board__dot"
                  />
                  {STATUS_LABEL[status]}
                  <span className="docs-board__column-count">
                    {columnTasks.length}
                  </span>
                </h2>
                <ul className="docs-board__tasks">
                  {columnTasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      onOpen={open}
                      task={task}
                    />
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      )}

      {mounted && openTask ? (
        <BoardTaskPanel
          onClose={() => open(null)}
          onOpen={open}
          task={openTask}
          tasks={tasks}
        />
      ) : null}
    </>
  )
}
