'use client'

import { ExternalLink, PanelRight, RotateCw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { DesignScenarios } from '@/components/design-scenarios'
import { PageToolbar } from '@/components/page-toolbar'
import {
  AUTH_APP,
  currentPage,
  type DesignApp,
  type DesignCatalogueOperation,
  type DesignContract,
  type DesignSession,
  entryOf,
  originOf,
  readableName,
  reportedPage,
  type ScenarioChoice,
} from '@/lib/design-page'
import { DESIGN_API_URL } from '@/lib/project'

const POLL_MILLISECONDS = 4000
const TIMEOUT_MILLISECONDS = 2000
const PAGE_READ_MILLISECONDS = 800
const PANEL_STORAGE_KEY = 'blueprint:design-scenarios'

const SESSIONS: {
  label: string
  session: DesignSession
}[] = [
  {
    label: 'Signed in',
    session: 'mocked',
  },
  {
    label: 'Sign-in flow',
    session: 'flow',
  },
]

async function readContract(): Promise<DesignContract | null> {
  try {
    const response = await fetch(`${DESIGN_API_URL}/__design`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MILLISECONDS),
    })

    return response.ok ? ((await response.json()) as DesignContract) : null
  } catch {
    return null
  }
}

async function readCatalogue(
  app: string,
): Promise<DesignCatalogueOperation[] | undefined> {
  try {
    const response = await fetch(
      `/api/design/operations?app=${encodeURIComponent(app)}`,
    )

    return response.ok
      ? ((await response.json()) as DesignCatalogueOperation[])
      : undefined
  } catch {
    return undefined
  }
}

function statusText(contract: DesignContract | null | undefined): string {
  if (contract === undefined) {
    return 'Finding contract'
  }
  if (contract === null) {
    return 'Contract offline'
  }
  return `Contract online · ${contract.routes} ${contract.routes === 1 ? 'route' : 'routes'}`
}

function stateOf(contract: DesignContract | null | undefined) {
  if (contract === undefined) {
    return 'checking'
  }
  return contract ? 'online' : 'offline'
}

function Segment<Value extends string>({
  label,
  onChange,
  options,
  value,
}: {
  label: string
  onChange: (value: Value) => void
  options: {
    label: string
    value: Value
  }[]
  value: Value | undefined
}) {
  return (
    <fieldset
      aria-label={label}
      className="design-segment"
    >
      {options.map((option) => (
        <button
          aria-pressed={option.value === value}
          key={option.value}
          onClick={() => {
            onChange(option.value)
          }}
          type="button"
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  )
}

export function Design({
  apps,
  selected,
  session: initialSession = 'mocked',
}: {
  apps: DesignApp[]
  selected?: string
  session?: DesignSession
}) {
  const [appName, setAppName] = useState(selected)
  const [sessions, setSessions] = useState<Record<string, DesignSession>>(
    selected
      ? {
          [selected]: initialSession,
        }
      : {},
  )
  const sessionOf = (name: string): DesignSession => sessions[name] ?? 'mocked'
  const [contract, setContract] = useState<DesignContract | null>()
  const [started, setStarted] = useState(false)
  const [panelOpen, setPanelOpen] = useState(true)
  const [catalogues, setCatalogues] = useState<
    Record<string, DesignCatalogueOperation[] | undefined>
  >({})
  const [mounted, setMounted] = useState<string[]>(
    selected
      ? [
          selected,
        ]
      : [],
  )
  const [loaded, setLoaded] = useState<Record<string, boolean>>({})
  const [reported, setReported] = useState<Record<string, string | undefined>>(
    {},
  )
  const frames = useRef(new Map<string, HTMLIFrameElement>())
  const lastRead = useRef(0)
  const pageRead = useRef<number | undefined>(undefined)
  const wentOffline = useRef(false)
  const reloadLatest = useRef<
    (next: DesignContract | null | undefined) => void
  >(() => undefined)

  const refresh = useCallback(async () => {
    lastRead.current += 1
    const read = lastRead.current
    const next = await readContract()

    if (read === lastRead.current) {
      setContract(next)
      if (next === null) {
        wentOffline.current = true
      } else {
        setStarted(true)
        // Os iframes ficaram montados: voltam na página em que estavam.
        if (wentOffline.current) {
          wentOffline.current = false
          reloadLatest.current(next)
        }
      }
    }

    return next
  }, [])

  useEffect(() => {
    void refresh()
    const timer = setInterval(() => {
      void refresh()
    }, POLL_MILLISECONDS)

    return () => {
      clearInterval(timer)
    }
  }, [
    refresh,
  ])

  useEffect(() => {
    setPanelOpen(window.localStorage.getItem(PANEL_STORAGE_KEY) !== 'closed')
  }, [])

  useEffect(() => {
    const listen = (event: MessageEvent) => {
      for (const app of apps) {
        const frameWindow = frames.current.get(app.name)?.contentWindow
        const fromThisApp = frameWindow === event.source
        if (!fromThisApp) {
          continue
        }
        // No fluxo de entrada a pessoa passa pelo `auth` dentro da moldura do app.
        const origins = [
          app.url,
          entryOf(app, apps, sessions[app.name] ?? 'mocked'),
        ].map(originOf)
        const url = origins
          .map((origin) => reportedPage(event.data, origin))
          .find((page) => page !== undefined)

        if (url) {
          setReported((current) => ({
            ...current,
            [app.name]: url,
          }))
          window.clearTimeout(pageRead.current)
          pageRead.current = window.setTimeout(() => {
            void refresh()
          }, PAGE_READ_MILLISECONDS)
        }
      }
    }

    window.addEventListener('message', listen)

    return () => {
      window.removeEventListener('message', listen)
      window.clearTimeout(pageRead.current)
    }
  }, [
    apps,
    refresh,
    sessions,
  ])

  const reloadApps = (next: DesignContract | null | undefined) => {
    for (const name of mounted) {
      const app = apps.find((candidate) => candidate.name === name)
      const frame = frames.current.get(name)

      if (!app || !frame) {
        continue
      }

      setLoaded((current) => ({
        ...current,
        [name]: false,
      }))
      frame.src = currentPage(
        next,
        entryOf(app, apps, sessionOf(name)),
        reported[name],
      ).url
    }
  }

  useEffect(() => {
    reloadLatest.current = reloadApps
  })

  const app = apps.find(({ name }) => name === appName)
  const page = app
    ? currentPage(
        contract,
        entryOf(app, apps, sessionOf(app.name)),
        reported[app.name],
      )
    : undefined
  // No fluxo de entrada quem está na tela pode ser o `auth`: os cenários são os dele.
  const shown =
    page && apps.find(({ url }) => originOf(url) === originOf(page.url))?.name
  const routes = contract?.routes

  const refreshCatalogue = useCallback(async (name: string) => {
    const operations = await readCatalogue(name)

    if (operations) {
      setCatalogues((current) => ({
        ...current,
        [name]: operations,
      }))
    }
  }, [])

  // De novo a cada volta do contrato: quem edita um mock pode ter criado um cenário.
  useEffect(() => {
    if (routes !== undefined && shown) {
      void refreshCatalogue(shown)
    }
  }, [
    refreshCatalogue,
    routes,
    shown,
  ])

  const post = (path: string, body?: unknown) =>
    fetch(`${DESIGN_API_URL}/__design/${path}`, {
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: {
        'content-type': 'application/json',
      },
      method: 'POST',
    }).catch(() => undefined)

  const chooseScenarios = async (choices: ScenarioChoice[]) => {
    const active = contract?.active ?? {}
    const moved = choices.filter(
      ({ operationId, scenario }) =>
        (active[operationId] ?? 'default') !== scenario,
    )

    if (moved.length === 0) {
      return
    }

    await Promise.all(moved.map((choice) => post('scenario', choice)))
    reloadApps(await refresh())
  }

  const resetEverything = async () => {
    await post('reset')
    reloadApps(await refresh())
  }

  const writeAddress = (name: string, session: DesignSession) => {
    window.history.replaceState(
      null,
      '',
      `/design?app=${encodeURIComponent(name)}${session === 'flow' ? '&session=flow' : ''}`,
    )
  }

  const chooseSession = (name: string, session: DesignSession) => {
    const target = apps.find((candidate) => candidate.name === name)
    const frame = frames.current.get(name)

    setSessions((current) => ({
      ...current,
      [name]: session,
    }))
    setReported((current) => ({
      ...current,
      [name]: undefined,
    }))
    writeAddress(name, session)

    if (target && frame) {
      setLoaded((current) => ({
        ...current,
        [name]: false,
      }))
      frame.src = entryOf(target, apps, session)
    }
  }

  const chooseApp = (name: string) => {
    setAppName(name)
    setMounted((current) => {
      const alreadyMounted = current.includes(name)
      return alreadyMounted
        ? current
        : [
            ...current,
            name,
          ]
    })
    writeAddress(name, sessionOf(name))
  }

  const showPanel = (open: boolean) => {
    setPanelOpen(open)
    window.localStorage.setItem(PANEL_STORAGE_KEY, open ? 'open' : 'closed')
  }

  const markLoaded = (name: string) => {
    setLoaded((current) => ({
      ...current,
      [name]: true,
    }))
    setMounted((current) =>
      current.length === apps.length ? current : apps.map((app) => app.name),
    )
  }

  const active = contract?.active ?? {}
  const changed = Object.keys(active).length
  const labelOf = (operationId: string) => {
    const [audience = '', name = operationId] = operationId.split('.')
    const summary =
      page?.operations.find(
        (operation) => operation.operationId === operationId,
      )?.summary ??
      catalogues[audience]?.find(
        (operation) => operation.operationId === operationId,
      )?.summary ??
      readableName(name)

    return audience === shown
      ? summary
      : `${readableName(audience)} · ${summary}`
  }

  return (
    <>
      <PageToolbar
        actions={
          <>
            {contract && app ? (
              <button
                aria-controls="design-scenarios"
                aria-expanded={panelOpen}
                aria-label={
                  changed > 0 ? `Scenarios, ${changed} changed` : 'Scenarios'
                }
                className="docs-design__button"
                onClick={() => {
                  showPanel(!panelOpen)
                }}
                type="button"
              >
                <PanelRight
                  aria-hidden
                  size={14}
                  strokeWidth={2}
                />
                Scenarios
                {changed > 0 ? (
                  <span className="design-count">{changed}</span>
                ) : null}
              </button>
            ) : null}
            <button
              aria-label="Reload"
              className="docs-design__button"
              data-icon
              onClick={() => {
                void refresh().then(reloadApps)
                if (shown) {
                  void refreshCatalogue(shown)
                }
              }}
              title="Reload"
              type="button"
            >
              <RotateCw
                aria-hidden
                size={14}
                strokeWidth={2}
              />
            </button>
            {page ? (
              <a
                aria-label="Open in new tab"
                className="docs-design__button"
                data-icon
                href={page.url}
                rel="noreferrer"
                target="_blank"
                title="Open in new tab"
              >
                <ExternalLink
                  aria-hidden
                  size={14}
                  strokeWidth={2}
                />
              </a>
            ) : null}
          </>
        }
        title="Design"
      >
        {apps.length > 0 ? (
          <Segment
            label="App"
            onChange={chooseApp}
            options={apps.map(({ name }) => ({
              label: readableName(name),
              value: name,
            }))}
            value={appName}
          />
        ) : null}

        {app && app.name !== AUTH_APP ? (
          <Segment
            label="Session"
            onChange={(session) => {
              chooseSession(app.name, session)
            }}
            options={SESSIONS.map(({ label, session }) => ({
              label,
              value: session,
            }))}
            value={sessionOf(app.name)}
          />
        ) : null}

        <span
          className="docs-design__status"
          data-state={stateOf(contract)}
          role="status"
          title={contract?.title}
        >
          {statusText(contract)}
        </span>
      </PageToolbar>

      {started && app ? (
        <div className="docs-design__stage">
          <div className="docs-design__viewport">
            {mounted.map((name) => {
              const target = apps.find((candidate) => candidate.name === name)

              return target ? (
                <iframe
                  className="docs-design__frame"
                  data-active={name === app.name ? '' : undefined}
                  data-loaded={loaded[name] ? '' : undefined}
                  key={name}
                  onLoad={() => {
                    markLoaded(name)
                  }}
                  ref={(element) => {
                    if (element) {
                      frames.current.set(name, element)
                    } else {
                      frames.current.delete(name)
                    }
                  }}
                  src={entryOf(target, apps, sessionOf(name))}
                  title={`App ${name}`}
                />
              ) : null
            })}
            {loaded[app.name] ? null : (
              <div
                className="docs-design__loading"
                role="status"
              >
                <span
                  aria-hidden
                  className="docs-design__spinner"
                />
                Loading {readableName(app.name)}
              </div>
            )}
            {contract === null ? (
              <div className="docs-design__offline">
                <Empty
                  contract={contract}
                  hasApp
                />
              </div>
            ) : null}
          </div>
          {contract && panelOpen ? (
            <DesignScenarios
              active={active}
              catalogue={shown ? catalogues[shown] : undefined}
              key={shown}
              labelOf={labelOf}
              onChoose={(choices) => {
                void chooseScenarios(choices)
              }}
              onClose={() => {
                showPanel(false)
              }}
              onReset={() => {
                void resetEverything()
              }}
              operations={page?.operations ?? []}
              path={page?.path}
            />
          ) : null}
        </div>
      ) : (
        <Empty
          contract={contract}
          hasApp={Boolean(app)}
        />
      )}
    </>
  )
}

function Empty({
  contract,
  hasApp,
}: {
  contract: DesignContract | null | undefined
  hasApp: boolean
}) {
  if (contract === undefined) {
    return <div className="docs-design__empty" />
  }

  return (
    <div className="docs-design__empty">
      {hasApp ? (
        <>
          <h2>Contract offline</h2>
          <p>
            Run <code>pnpm design</code> at the root. This page comes back on
            its own.
          </p>
        </>
      ) : (
        <>
          <h2>No app to show</h2>
          <p>
            A folder in <code>apps/</code> with a <code>vite.config</code> is
            missing.
          </p>
        </>
      )}
    </div>
  )
}
