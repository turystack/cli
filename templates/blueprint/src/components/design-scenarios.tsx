'use client'

import { ChevronRight, Search, Undo2, X } from 'lucide-react'
import { useState } from 'react'

import {
  DEFAULT_SCENARIO,
  type DesignCatalogueOperation,
  type DesignOperation,
  groupBySubject,
  matchesSearch,
  orderScenarios,
  pageStates,
  readableName,
  type ScenarioChoice,
} from '@/lib/design-page'

/** Até aqui os assuntos já começam abertos: a lista inteira cabe numa olhada. */
const FEW_OPERATIONS = 20

function Operation({
  onChoose,
  operation,
}: {
  onChoose: (choices: ScenarioChoice[]) => void
  operation: DesignOperation
}) {
  const { method, operationId, path, scenario, scenarios, summary } = operation
  const changed = scenario !== DEFAULT_SCENARIO

  return (
    <li
      className="design-operation"
      data-changed={changed ? '' : undefined}
    >
      <span
        className="design-operation__name"
        title={`${method} ${path}`}
      >
        <span className="design-operation__summary">{summary}</span>
        <code data-method={method}>{method}</code>
      </span>
      {scenarios.length > 1 ? (
        <fieldset
          aria-label={`Scenario of ${summary}`}
          className="design-options"
        >
          {orderScenarios(scenarios).map((name) => (
            <button
              aria-pressed={name === scenario}
              className="design-option"
              data-default={name === DEFAULT_SCENARIO ? '' : undefined}
              key={name}
              onClick={() => {
                onChoose([
                  {
                    operationId,
                    scenario: name,
                  },
                ])
              }}
              type="button"
            >
              {readableName(name)}
            </button>
          ))}
        </fieldset>
      ) : (
        <span className="design-operation__note">Default only</span>
      )}
    </li>
  )
}

/**
 * Os cenários do app na tela: os da página aberta, os de todas as outras
 * operações por assunto e, no rodapé, o que está fora do `default`. O alterado
 * fica no rodapé para a lista não pular debaixo do ponteiro a cada troca.
 */
export function DesignScenarios({
  active,
  catalogue,
  labelOf,
  onChoose,
  onClose,
  onReset,
  operations,
  path,
}: {
  active: Record<string, string>
  /** `undefined` enquanto a lista do app não chega. */
  catalogue: DesignCatalogueOperation[] | undefined
  labelOf: (operationId: string) => string
  onChoose: (choices: ScenarioChoice[]) => void
  onClose: () => void
  onReset: () => void
  operations: DesignOperation[]
  path?: string
}) {
  const [typed, setTyped] = useState('')
  const search = typed.trim()
  const states = pageStates(operations)
  const onPage = operations.filter((operation) =>
    matchesSearch(operation, search),
  )
  const others = (catalogue ?? [])
    .filter(
      ({ operationId }) =>
        !operations.some((operation) => operation.operationId === operationId),
    )
    .map((operation) => ({
      ...operation,
      scenario: active[operation.operationId] ?? DEFAULT_SCENARIO,
    }))
  const found = others.filter((operation) => matchesSearch(operation, search))
  const changed = Object.entries(active)
  const startsOpen = search !== '' || others.length <= FEW_OPERATIONS

  return (
    <aside
      aria-label="Scenarios"
      className="design-panel"
      id="design-scenarios"
    >
      <header className="design-panel__header">
        <h2>Scenarios</h2>
        <button
          aria-label="Hide scenarios"
          className="docs-design__button"
          data-icon
          onClick={onClose}
          title="Hide scenarios"
          type="button"
        >
          <X
            aria-hidden
            size={14}
            strokeWidth={2}
          />
        </button>
      </header>

      <label className="design-search">
        <Search
          aria-hidden
          size={14}
          strokeWidth={2}
        />
        <input
          aria-label="Search operations and scenarios"
          onChange={(event) => {
            setTyped(event.target.value)
          }}
          placeholder="Search"
          type="search"
          value={typed}
        />
      </label>

      <div className="design-panel__body">
        <section aria-labelledby="design-this-page">
          <div className="design-group__header">
            <h3 id="design-this-page">This page</h3>
            {path ? <code title={path}>{path}</code> : null}
          </div>
          {states.length > 0 && search === '' ? (
            <fieldset className="design-page-state">
              <legend>All reads</legend>
              {states.map(({ applied, choices, name, reads }) => (
                <button
                  aria-pressed={applied}
                  className="design-option"
                  data-default={name === DEFAULT_SCENARIO ? '' : undefined}
                  key={name}
                  onClick={() => {
                    onChoose(choices)
                  }}
                  title={`${reads} ${reads === 1 ? 'read has' : 'reads have'} it`}
                  type="button"
                >
                  {readableName(name)}
                </button>
              ))}
            </fieldset>
          ) : null}
          {onPage.length > 0 ? (
            <ul className="design-operations">
              {onPage.map((operation) => (
                <Operation
                  key={operation.operationId}
                  onChoose={onChoose}
                  operation={operation}
                />
              ))}
            </ul>
          ) : (
            <p className="design-panel__note">
              {operations.length > 0 ? 'No matches' : 'No calls yet'}
            </p>
          )}
        </section>

        <section aria-labelledby="design-all-operations">
          <div className="design-group__header">
            <h3 id="design-all-operations">Other operations</h3>
            {catalogue ? <span>{found.length}</span> : null}
          </div>
          {catalogue && found.length === 0 ? (
            <p className="design-panel__note">No matches</p>
          ) : null}
          {catalogue ? null : (
            <p
              className="design-panel__note"
              role="status"
            >
              Loading
            </p>
          )}
          {groupBySubject(found).map(([subject, group]) => (
            <details
              className="design-subject"
              key={`${subject}${search === '' ? '' : ':search'}`}
              open={startsOpen}
            >
              <summary>
                <ChevronRight
                  aria-hidden
                  size={14}
                  strokeWidth={2}
                />
                {readableName(subject)}
                <span>{group.length}</span>
              </summary>
              <ul className="design-operations">
                {group.map((operation) => (
                  <Operation
                    key={operation.operationId}
                    onChoose={onChoose}
                    operation={operation}
                  />
                ))}
              </ul>
            </details>
          ))}
        </section>
      </div>

      <footer className="design-panel__footer">
        <div className="design-group__header">
          <h3>Changed</h3>
          <span>{changed.length}</span>
          {changed.length > 0 ? (
            <button
              className="design-link"
              onClick={() => {
                onChoose(
                  changed.map(([operationId]) => ({
                    operationId,
                    scenario: DEFAULT_SCENARIO,
                  })),
                )
              }}
              type="button"
            >
              Clear all
            </button>
          ) : null}
        </div>
        {changed.length > 0 ? (
          <ul className="design-changes">
            {changed.map(([operationId, scenario]) => (
              <li key={operationId}>
                <span title={operationId}>{labelOf(operationId)}</span>
                <strong>{readableName(scenario)}</strong>
                <button
                  aria-label={`Back to default: ${labelOf(operationId)}`}
                  className="design-link"
                  onClick={() => {
                    onChoose([
                      {
                        operationId,
                        scenario: DEFAULT_SCENARIO,
                      },
                    ])
                  }}
                  title="Back to default"
                  type="button"
                >
                  <Undo2
                    aria-hidden
                    size={14}
                    strokeWidth={2}
                  />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <button
          className="docs-design__button design-panel__reset"
          onClick={onReset}
          title="Every scenario and the mock data back to the start"
          type="button"
        >
          Reset scenarios and data
        </button>
      </footer>
    </aside>
  )
}
