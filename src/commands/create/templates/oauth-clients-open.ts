import type { GeneratedFiles } from '../../../workspace/fs.js'

// turystack-proof:pattern-data — this file emits a package's source as text.

export const REACT_ENTRY = 'src/react/index.tsx'

/** What the package's browser half exports once an app of the repository is public. */
export const OPEN_EXPORTS = `export { OpenAuthProvider } from '@/react/open/open-auth-provider.js'
export { OpenSession } from '@/react/open/open-session.js'
export type { OpenSessionContextValue } from '@/react/open/open-session-context.js'
export {
  OpenSessionContext,
  useOpenSession,
} from '@/react/open/open-session-context.js'
export { SessionBoundary } from '@/react/open/session-boundary.js'
`

const OPEN_SESSION_CONTEXT = `import { createContext, use } from 'react'

import type { Session } from '@/react/session/session.js'

export type OpenSessionContextValue = {
  /** \`null\` while nobody is signed in: an open page renders all the same. */
  session: Session | null
  /** Sends the person to sign in, and brings them back to this address. */
  signIn: () => void
}

export const OpenSessionContext = createContext<OpenSessionContextValue | null>(
  null,
)

/** Whether someone is signed in, and the way to sign in, for a page that opens signed out. */
export function useOpenSession(): OpenSessionContextValue {
  const value = use(OpenSessionContext)

  if (!value) {
    throw new Error('useOpenSession must be used inside <OpenAuthProvider>')
  }

  return value
}
`

const OPEN_SESSION_CONTEXT_TEST = `import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { useOpenSession } from '@/react/open/open-session-context.js'

describe('useOpenSession', () => {
  it('refuses to answer outside OpenAuthProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)

    expect(() => renderHook(() => useOpenSession())).toThrow(
      'useOpenSession must be used inside <OpenAuthProvider>',
    )
  })
})
`

const OPEN_SESSION = `import type { ReactNode } from 'react'

import {
  type OpenSessionContextValue,
  useOpenSession,
} from '@/react/open/open-session-context.js'

/**
 * What a page that renders either way shows: its children read who is signed
 * in, and the way to sign in — so a route composes it and calls no hook.
 */
export function OpenSession({
  children,
}: {
  children: (value: OpenSessionContextValue) => ReactNode
}) {
  return children(useOpenSession())
}
`

const OPEN_SESSION_TEST = `import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { OpenSession } from '@/react/open/open-session.js'
import { OpenSessionContext } from '@/react/open/open-session-context.js'
import type { Session } from '@/react/session/session.js'

function mount(session: Session | null) {
  render(
    <OpenSessionContext
      value={{
        session,
        signIn: vi.fn(),
      }}
    >
      <OpenSession>
        {(value) => (value.session ? 'signed in' : 'signed out')}
      </OpenSession>
    </OpenSessionContext>,
  )
}

describe('OpenSession', () => {
  it('shows the page signed out', () => {
    mount(null)

    expect(screen.getByText('signed out')).toBeDefined()
  })

  it('shows the page to who is signed in', () => {
    mount({
      expires_at: Number.MAX_SAFE_INTEGER,
    })

    expect(screen.getByText('signed in')).toBeDefined()
  })
})
`

const OPEN_AUTH_PROVIDER = `import { type ReactNode, useCallback } from 'react'

import type { ClientId } from '@/clients.js'

import { OpenSessionContext } from '@/react/open/open-session-context.js'
import { useSessionPhase } from '@/react/provider/use-session-phase.js'
import { beginSignIn } from '@/react/session/auth.client.js'

/**
 * The authentication of a public application: it wraps the whole tree and
 * holds nothing back from a person signed out. Only coming back from the
 * sign-in, or going to it for a step a link asked for, shows \`pending\`. The
 * pages that need a person sit inside \`SessionBoundary\`.
 */
export function OpenAuthProvider({
  children,
  client,
  pending = null,
}: {
  children: ReactNode
  client: ClientId
  pending?: ReactNode
}) {
  const phase = useSessionPhase(client)
  const signIn = useCallback(() => {
    void beginSignIn(client)
  }, [
    client,
  ])

  if (phase.kind === 'callback' || phase.kind === 'signing-in') {
    return pending
  }

  return (
    <OpenSessionContext
      value={{
        session: phase.kind === 'ready' ? phase.session : null,
        signIn,
      }}
    >
      {children}
    </OpenSessionContext>
  )
}
`

function renderOpenAuthProviderTest(client: string): string {
  return `import { act, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { OpenAuthProvider } from '@/react/open/open-auth-provider.js'
import {
  type OpenSessionContextValue,
  useOpenSession,
} from '@/react/open/open-session-context.js'
import { readVerifier, writeSession } from '@/react/session/session.js'

const LATER = Date.now() + 3_600_000

let current: OpenSessionContextValue | undefined

function Probe() {
  current = useOpenSession()

  return 'the open page'
}

function mount() {
  const request = vi.fn()
  const assign = vi.fn()

  vi.stubGlobal('fetch', request)
  vi.stubGlobal('location', {
    assign,
    href: window.location.href,
    origin: window.location.origin,
    pathname: window.location.pathname,
    search: window.location.search,
  })
  render(
    <OpenAuthProvider client="${client}" pending="waiting">
      <Probe />
    </OpenAuthProvider>,
  )

  return {
    assign,
    request,
  }
}

describe('OpenAuthProvider', () => {
  it('renders an open page signed out at once, asking nothing and going nowhere', () => {
    const { assign, request } = mount()

    expect(screen.getByText('the open page')).toBeDefined()
    expect(current?.session).toBeNull()
    expect(request).not.toHaveBeenCalled()
    expect(assign).not.toHaveBeenCalled()
  })

  it('sends an action that needs a person to sign in, remembering the address to come back to', async () => {
    window.history.replaceState(null, '', '/plans?kind=team')

    const { assign } = mount()

    act(() => current?.signIn())

    await waitFor(() => {
      expect(assign).toHaveBeenCalledTimes(1)
    })

    const target = new URL(String(assign.mock.calls[0]?.[0]))

    expect(target.pathname).toBe('/api/v1/auth/authorize')
    expect(target.searchParams.get('client_id')).toBe('${client}')
    expect(readVerifier().returnTo).toBe('/plans?kind=team')
  })

  it('says who is signed in to a page that renders either way', () => {
    writeSession({
      expires_at: LATER,
    })
    mount()

    expect(screen.getByText('the open page')).toBeDefined()
    expect(current?.session).toEqual({
      expires_at: LATER,
    })
  })

  it('waits only while it goes to the step a link asked for', () => {
    window.history.replaceState(null, '', '/?login_hint=invitation%3Aa-token')
    mount()

    expect(screen.getByText('waiting')).toBeDefined()
    expect(screen.queryByText('the open page')).toBeNull()
  })
})
`
}

const SESSION_BOUNDARY = `import { type ReactNode, useEffect } from 'react'

import { useOpenSession } from '@/react/open/open-session-context.js'
import { SessionContext } from '@/react/provider/session-context.js'
import { endSession } from '@/react/session/session-control.js'

/**
 * The boundary of a public application's authenticated tree, mounted once in
 * its pathless layout: no session, no page — the person goes to sign in and
 * comes back to the address they asked for. Inside it \`useSession\` always
 * has one.
 */
export function SessionBoundary({
  children,
  pending = null,
}: {
  children: ReactNode
  pending?: ReactNode
}) {
  const { session, signIn } = useOpenSession()
  const signedOut = session === null

  useEffect(() => {
    if (signedOut) {
      signIn()
    }
  }, [
    signIn,
    signedOut,
  ])

  if (session === null) {
    return pending
  }

  return (
    <SessionContext
      value={{
        expire: endSession,
        session,
      }}
    >
      {children}
    </SessionContext>
  )
}
`

const SESSION_BOUNDARY_TEST = `import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { OpenSessionContext } from '@/react/open/open-session-context.js'
import { SessionBoundary } from '@/react/open/session-boundary.js'
import { useSession } from '@/react/provider/session-context.js'
import type { Session } from '@/react/session/session.js'

const SESSION = {
  expires_at: Number.MAX_SAFE_INTEGER,
}

function Page() {
  const { session } = useSession()

  return \`signed in until \${session.expires_at}\`
}

function mount(session: Session | null) {
  const signIn = vi.fn()

  render(
    <OpenSessionContext
      value={{
        session,
        signIn,
      }}
    >
      <SessionBoundary pending="waiting">
        <Page />
      </SessionBoundary>
    </OpenSessionContext>,
  )

  return signIn
}

describe('SessionBoundary', () => {
  it('sends a person signed out to sign in, and never shows the page', () => {
    const signIn = mount(null)

    expect(signIn).toHaveBeenCalledTimes(1)
    expect(screen.getByText('waiting')).toBeDefined()
  })

  it('gives the page the session of who is signed in', () => {
    const signIn = mount(SESSION)

    expect(
      screen.getByText(\`signed in until \${SESSION.expires_at}\`),
    ).toBeDefined()
    expect(signIn).not.toHaveBeenCalled()
  })
})
`

/**
 * What `packages/oauth-clients` gains with the repository's first public app:
 * a provider that lets a page render signed out, and the boundary of the
 * pages that need a person. A repository of private apps has none of it.
 */
export function generateOpenAuthFiles(client: string): GeneratedFiles {
  return {
    'src/react/open/open-auth-provider.test.tsx':
      renderOpenAuthProviderTest(client),
    'src/react/open/open-auth-provider.tsx': OPEN_AUTH_PROVIDER,
    'src/react/open/open-session-context.test.ts': OPEN_SESSION_CONTEXT_TEST,
    'src/react/open/open-session-context.ts': OPEN_SESSION_CONTEXT,
    'src/react/open/open-session.test.tsx': OPEN_SESSION_TEST,
    'src/react/open/open-session.tsx': OPEN_SESSION,
    'src/react/open/session-boundary.test.tsx': SESSION_BOUNDARY_TEST,
    'src/react/open/session-boundary.tsx': SESSION_BOUNDARY,
  }
}
