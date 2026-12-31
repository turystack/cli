'use client'

import {
  Check,
  CircleDashed,
  ExternalLink,
  Maximize2,
  OctagonAlert,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { type ReactNode, useEffect, useRef, useState } from 'react'

import { Overlay } from '@/components/overlay'
import { PanelSection } from '@/components/panel-section'
import {
  type CaseState,
  formatDate,
  type Mode,
  type Part,
  type PartName,
  type RuleLink,
  type Size,
  type Status,
  type TaskEvidence,
  type TaskPart,
  type TaskTest,
  type TaskView,
  type Wait,
} from '@/lib/board-task'

export const STATUS_LABEL: Record<Status, string> = {
  blocked: 'Blocked',
  doing: 'Doing',
  done: 'Done',
  open: 'Open',
  superseded: 'Superseded',
}

const CASE_STATE: Record<
  CaseState,
  {
    Icon: typeof Check
    label: string
  }
> = {
  failed: {
    Icon: X,
    label: 'Failed',
  },
  passed: {
    Icon: Check,
    label: 'Passed',
  },
  planned: {
    Icon: CircleDashed,
    label: 'Planned',
  },
}

const MODE_LABEL: Record<Mode, string> = {
  talk: 'Only talk: the screen is checked at the end',
  together: 'Building together: contract and screen made in the conversation',
}

const SIZE_LABEL: Record<Size, string> = {
  large: 'Large',
  medium: 'Medium',
  small: 'Small',
}

const PART_LABEL: Record<Part, string> = {
  backend: 'Backend',
  contract: 'Contract',
  e2e: 'E2E and proofs',
  frontend: 'Frontend',
  'frontend-draft': 'Frontend without contract',
}

/** `T-48.2 Cancel an order`; sem id nem título, o nome da parte. */
function partLabel({ id, part, title }: PartName): string {
  const name = title ?? PART_LABEL[part]
  return id ? `${id} ${name}` : name
}

/** Até três, pelo id; mais que isso, só quantos. */
function waitsText(waits: Wait[]): string {
  return waits.length > 3
    ? `${waits.length} parts`
    : waits.map(waitLabel).join(' and ')
}

function waitLabel(wait: Wait): string {
  if (wait === 'approval') {
    return 'the approval of the list'
  }
  if (wait === 'validation') {
    return 'the check of the screen and the contract'
  }
  return wait.id ?? partLabel(wait)
}

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span
      className="docs-board__status"
      data-status={status}
    >
      {STATUS_LABEL[status]}
    </span>
  )
}

function Rule({ rule }: { rule: RuleLink }) {
  if (!rule.href) {
    return (
      <code
        className="docs-board__id"
        data-state={rule.state}
        title={rule.state === 'retired' ? 'Retired' : 'Not in the docs'}
      >
        {rule.id}
      </code>
    )
  }
  return (
    <Link
      className="docs-board__id"
      data-state={rule.state}
      href={rule.href}
      title={rule.state === 'retired' ? 'Retired' : undefined}
    >
      {rule.id}
    </Link>
  )
}

function Touches({ touches }: { touches: TaskView['touches'] }) {
  const chips: {
    href?: string
    kind: string
    name: string
  }[] = [
    ...touches.apps.map((name) => ({
      kind: 'App',
      name,
    })),
    ...touches.apis.map((name) => ({
      kind: 'API',
      name,
    })),
    ...touches.domains.map((name) => ({
      href: `/domains/${name}`,
      kind: 'Domain',
      name,
    })),
    ...touches.consumers.map((name) => ({
      kind: 'Consumer',
      name,
    })),
    ...touches.schedules.map((name) => ({
      kind: 'Schedule',
      name,
    })),
    ...touches.events.map((name) => ({
      kind: 'Event',
      name,
    })),
  ]
  return (
    <dl className="docs-board__touches">
      {chips.map((chip) => (
        <div key={`${chip.kind}-${chip.name}`}>
          <dt>{chip.kind}</dt>
          <dd>
            {chip.href ? <Link href={chip.href}>{chip.name}</Link> : chip.name}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function Test({ test }: { test: TaskTest }) {
  const { Icon, label } = CASE_STATE[test.state]
  return (
    <li
      className="docs-board__test"
      data-state={test.state}
    >
      <span className="docs-board__test-state">
        <Icon
          aria-hidden
          size={14}
          strokeWidth={2.5}
        />
        {label}
      </span>
      <div>
        <p>{test.text}</p>
        <div className="docs-board__test-meta">
          <code>{test.id}</code>
          <span>{test.level}</span>
          {test.rule ? <Rule rule={test.rule} /> : null}
        </div>
        {test.test ? (
          <code className="docs-board__test-file">{test.test}</code>
        ) : null}
      </div>
    </li>
  )
}

function PartRow({ part }: { part: TaskPart }) {
  const { doneAt, lead, places, reportHref, startedAt, status, waitsFor } = part
  const isDone = status === 'done'
  return (
    <li className="docs-board__test">
      <StatusBadge status={status} />
      <div>
        <p>{partLabel(part)}</p>
        <div className="docs-board__test-meta">
          <span>{lead}</span>
          {status === 'doing' ? (
            <span>Started {formatDate(startedAt)}</span>
          ) : null}
          {isDone ? <span>Done {formatDate(doneAt)}</span> : null}
          {waitsFor ? (
            <span>
              {waitsFor.length > 0
                ? `Waits for ${waitsText(waitsFor)}`
                : 'Ready to start'}
            </span>
          ) : null}
          {isDone && reportHref ? (
            <ReportLink href={reportHref}>Report</ReportLink>
          ) : null}
          {isDone && !reportHref ? (
            <span className="docs-board__missing">Missing report</span>
          ) : null}
        </div>
        {places ? (
          <code className="docs-board__test-file">{places.join(', ')}</code>
        ) : null}
      </div>
    </li>
  )
}

function ReportLink({ children, href }: { children: ReactNode; href: string }) {
  return (
    <a
      className="docs-board__report"
      href={href}
      rel="noopener"
      target="_blank"
    >
      {children}
      <ExternalLink
        aria-hidden
        size={14}
        strokeWidth={2}
      />
    </a>
  )
}

function DeliveryFacts({ task }: { task: TaskView }) {
  const { discovery, milestone, mode, size } = task
  return (
    <dl className="docs-board__facts">
      {mode ? (
        <div>
          <dt>Mode</dt>
          <dd>{MODE_LABEL[mode]}</dd>
        </div>
      ) : null}
      {size ? (
        <div>
          <dt>Size</dt>
          <dd>{SIZE_LABEL[size]}</dd>
        </div>
      ) : null}
      {milestone ? (
        <div>
          <dt>Milestone</dt>
          <dd>{milestone}</dd>
        </div>
      ) : null}
      {discovery ? (
        <div>
          <dt>Why</dt>
          <dd>
            {discovery.href ? (
              <Link href={discovery.href}>{discovery.name}</Link>
            ) : (
              discovery.name
            )}
          </dd>
        </div>
      ) : null}
    </dl>
  )
}

function EvidenceItem({
  evidence,
  onEnlarge,
}: {
  evidence: TaskEvidence
  onEnlarge: () => void
}) {
  const { caption, href, kind, name, poster } = evidence
  if (!href) {
    return (
      <li className="docs-board__missing">
        Missing file: <code>{name}</code>
      </li>
    )
  }
  return (
    <li>
      <figure className="docs-board__figure">
        {kind === 'video' ? (
          <video
            aria-label={caption}
            controls
            muted
            playsInline
            poster={poster}
            preload="metadata"
            src={href}
          />
        ) : (
          <button
            aria-label={`Enlarge: ${caption}`}
            className="docs-board__enlarge"
            onClick={onEnlarge}
            type="button"
          >
            <picture>
              {/* Parado para quem pede menos movimento; ampliar é que anima. */}
              {poster ? (
                <source
                  media="(prefers-reduced-motion: reduce)"
                  srcSet={poster}
                />
              ) : null}
              <img
                alt=""
                src={href}
              />
            </picture>
            <span aria-hidden>
              <Maximize2
                size={14}
                strokeWidth={2}
              />
            </span>
          </button>
        )}
        <figcaption>
          {kind === 'image' ? null : <b>{kind === 'gif' ? 'GIF' : 'Video'}</b>}
          {caption}
        </figcaption>
      </figure>
    </li>
  )
}

function Approval({
  at,
  by,
  label,
}: {
  at?: string | null
  by?: string | null
  label: string
}) {
  return (
    <div>
      <dt>{label}</dt>
      <dd data-pending={by ? undefined : ''}>
        {by ? `${by} · ${formatDate(at)}` : 'Pending'}
      </dd>
    </div>
  )
}

function TaskLink({
  id,
  onOpen,
  tasks,
}: {
  id: string
  onOpen: (id: string) => void
  tasks: TaskView[]
}) {
  const task = tasks.find((candidate) => candidate.id === id)
  if (!task) {
    return <code className="docs-board__id">{id}</code>
  }
  return (
    <button
      className="docs-board__task-link"
      onClick={() => onOpen(id)}
      type="button"
    >
      <code>{id}</code>
      <span>{task.title}</span>
      <StatusBadge status={task.status} />
    </button>
  )
}

export function BoardTaskPanel({
  onClose,
  onOpen,
  task,
  tasks,
}: {
  onClose: () => void
  onOpen: (id: string) => void
  task: TaskView
  tasks: TaskView[]
}) {
  const [enlarged, setEnlarged] = useState<TaskEvidence>()
  const body = useRef<HTMLDivElement>(null)
  const blocks = tasks.filter(
    ({ dependsOn, status }) =>
      status !== 'superseded' && dependsOn.includes(task.id),
  )
  const hasEvidence = task.evidence.length > 0 || task.reports.length > 0
  const hasDeliveryFacts = [
    task.mode,
    task.size,
    task.milestone,
    task.discovery,
  ].some(Boolean)
  const { id } = task

  // Trocar de task pelo vínculo volta ao começo do painel.
  useEffect(() => {
    if (id) {
      body.current?.scrollTo(0, 0)
    }
  }, [
    id,
  ])

  return (
    <Overlay
      className="docs-board__panel"
      label={`${task.id} ${task.title}`}
      onClose={onClose}
    >
      <header className="docs-board__panel-bar">
        <code>{task.id}</code>
        <StatusBadge status={task.status} />
        <span className="docs-board__owner">{task.owner}</span>
        <button
          aria-label="Close"
          className="docs-board__icon-button"
          onClick={onClose}
          type="button"
        >
          <X
            aria-hidden
            size={18}
            strokeWidth={2}
          />
        </button>
      </header>

      <div
        className="docs-board__panel-body"
        ref={body}
      >
        <div className="docs-board__heading">
          <h2>{task.title}</h2>
          <Touches touches={task.touches} />
          {task.blockedBy ? (
            <p className="docs-board__blocked">
              <OctagonAlert
                aria-hidden
                size={16}
                strokeWidth={2}
              />
              {task.blockedBy}
            </p>
          ) : null}
        </div>

        <PanelSection title="Goal">
          <p className="docs-board__goal">{task.intent}</p>
        </PanelSection>

        {hasDeliveryFacts ? (
          <PanelSection title="Delivery">
            <DeliveryFacts task={task} />
          </PanelSection>
        ) : null}

        {task.parts.length > 0 ? (
          <PanelSection
            count={task.parts.length}
            title="Parts"
          >
            <ol className="docs-board__tests">
              {task.parts.map((part) => (
                <PartRow
                  key={part.id ?? part.part}
                  part={part}
                />
              ))}
            </ol>
          </PanelSection>
        ) : null}

        <PanelSection
          count={task.tests.length}
          title="Tests"
        >
          {task.tests.length > 0 ? (
            <ul className="docs-board__tests">
              {task.tests.map((test) => (
                <Test
                  key={test.id}
                  test={test}
                />
              ))}
            </ul>
          ) : (
            <p className="docs-board__none">No tests yet.</p>
          )}
        </PanelSection>

        <PanelSection
          count={task.evidence.length}
          title="Evidence"
        >
          {task.evidence.length > 0 ? (
            <ul className="docs-board__evidence">
              {task.evidence.map((evidence) => (
                <EvidenceItem
                  evidence={evidence}
                  key={evidence.name}
                  onEnlarge={() => setEnlarged(evidence)}
                />
              ))}
            </ul>
          ) : null}
          {task.reports.map(({ at, href }) =>
            href ? (
              <ReportLink
                href={href}
                key={href}
              >
                Report · {formatDate(at)}
              </ReportLink>
            ) : (
              <p
                className="docs-board__missing"
                key={at}
              >
                Missing report · {formatDate(at)}
              </p>
            ),
          )}
          {hasEvidence ? null : (
            <p className="docs-board__none">No evidence yet.</p>
          )}
        </PanelSection>

        <PanelSection title="Approvals">
          <dl className="docs-board__facts">
            <Approval
              at={task.designValidatedAt}
              by={task.designValidatedBy}
              label="Design"
            />
            <Approval
              at={task.approvedAt}
              by={task.approvedBy}
              label="Start"
            />
          </dl>
        </PanelSection>

        {task.rules.length > 0 ? (
          <PanelSection title="Rules">
            <div className="docs-board__ids">
              {task.rules.map((rule) => (
                <Rule
                  key={rule.id}
                  rule={rule}
                />
              ))}
            </div>
          </PanelSection>
        ) : null}

        {[
          {
            ids: task.supersededBy
              ? [
                  task.supersededBy,
                ]
              : [],
            title: 'Superseded by',
          },
          {
            ids: task.dependsOn,
            title: 'Depends on',
          },
          {
            ids: blocks.map((other) => other.id),
            title: 'Needed by',
          },
        ].map(({ ids, title }) =>
          ids.length > 0 ? (
            <PanelSection
              key={title}
              title={title}
            >
              {ids.map((other) => (
                <TaskLink
                  id={other}
                  key={other}
                  onOpen={onOpen}
                  tasks={tasks}
                />
              ))}
            </PanelSection>
          ) : null,
        )}

        {task.history.length > 0 ? (
          <PanelSection title="History">
            <ol className="docs-board__history">
              {task.history.map(({ at, by, status }) => (
                <li key={`${status}-${at}`}>
                  <span>{formatDate(at)}</span>
                  <StatusBadge status={status as Status} />
                  <span>{by}</span>
                </li>
              ))}
            </ol>
          </PanelSection>
        ) : null}
      </div>

      {enlarged ? (
        <Overlay
          className="docs-board__lightbox"
          label={enlarged.caption}
          onClose={() => setEnlarged(undefined)}
        >
          {/* biome-ignore lint/performance/noImgElement: arquivo local, já no tamanho certo */}
          <img
            alt={enlarged.caption}
            src={enlarged.href}
          />
          <p>{enlarged.caption}</p>
          <button
            aria-label="Close"
            className="docs-board__icon-button"
            onClick={() => setEnlarged(undefined)}
            type="button"
          >
            <X
              aria-hidden
              size={18}
              strokeWidth={2}
            />
          </button>
        </Overlay>
      ) : null}
    </Overlay>
  )
}
