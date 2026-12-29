import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from '@turystack/react-ui'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'

import { UserSessionList } from '@/features/account/components/user-session-list/user-session-list.js'
import type { UserSessionsRead } from '@/features/account/components/user-session-list/user-session-list.types.js'
import type { UserOtherSessionsRevocation } from '@/register.js'
import {
  deniedOutcome,
  emptyOutcome,
  failedOutcome,
  pendingOutcome,
  successOutcome,
} from '@/support/test/fixtures/data-outcome.js'
import {
  makeUserSession,
  makeUserSessions,
  makeUserSessionsRead,
} from '@/support/test/fixtures/user-sessions.js'
import { messages } from '@/support/test/messages.js'
import { SHIPPED_PERMISSION_KEYS } from '@/support/shipped-permissions/shipped-permissions.constants.js'

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const revoke = vi.fn(() => new Promise<unknown>(() => undefined))
const revokeOthers = vi.fn(
  () => new Promise<UserOtherSessionsRevocation>(() => undefined),
)

function mount(sessions: UserSessionsRead = makeUserSessionsRead()) {
  return renderWithProviders(
    <UserSessionList
      audience="__ROLE_APP__"
      onRevokeOtherSessions={revokeOthers}
      onRevokeSession={revoke}
      sessions={sessions}
    />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )
}

/** The browser sees the end of the list as soon as the list watches it. */
function bringTheEndIntoView() {
  class Watcher {
    constructor(private readonly callback: IntersectionObserverCallback) {}

    observe() {
      this.callback(
        [
          {
            isIntersecting: true,
          } as IntersectionObserverEntry,
        ],
        this as unknown as IntersectionObserver,
      )
    }

    disconnect() {}

    takeRecords() {
      return []
    }

    unobserve() {}
  }

  vi.stubGlobal('IntersectionObserver', Watcher)
}

const copy = messages.iam.security.sessions

function retry() {
  return screen.queryByRole('button', {
    name: messages.app.actions.tryAgain,
  })
}

/** Opens the item's options and answers its sign-out item. */
async function endItem(device: string) {
  await userEvent.setup().click(
    screen.getByRole('button', {
      name: messages.app.actions.optionsOf.replace('{name}', device),
    }),
  )

  return screen.findByRole('menuitem', {
    name: copy.end,
  })
}

describe('the outcomes of the sessions read @five-outcomes', () => {
  it('pending: draws the items to come, and no retry', () => {
    mount(makeUserSessionsRead(pendingOutcome()))

    expect(screen.getByTestId('list-loading')).toBeDefined()
    expect(retry()).toBeNull()
  })

  it('empty: says no session is signed in', async () => {
    mount(makeUserSessionsRead(emptyOutcome()))

    expect(await screen.findByText(copy.empty)).toBeDefined()
  })

  it('error: the refusal in its words, with a retry', async () => {
    mount(
      makeUserSessionsRead(
        failedOutcome(
          apiFailure(503, 'SERVICE_UNAVAILABLE', 'Service Unavailable'),
        ),
      ),
    )

    expect(
      await screen.findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
    expect(retry()).not.toBeNull()
  })

  it('denied: the reason in place of the items, with no retry @denial-visible', async () => {
    mount(makeUserSessionsRead(deniedOutcome(messages.access.errors.forbidden)))

    expect(
      await screen.findByText(messages.access.errors.forbidden),
    ).toBeDefined()
    expect(retry()).toBeNull()
  })

  it('success: a plain list, no table and no card, each device with where and when, the one in use marked', async () => {
    mount()

    const list = await screen.findByRole('list', {
      name: copy.list,
    })

    expect(within(list).getAllByRole('listitem')).toHaveLength(2)
    expect(screen.queryByRole('table')).toBeNull()
    expect(within(list).getByText('Chrome on macOS')).toBeDefined()
    expect(within(list).getByText('Safari on iOS')).toBeDefined()
    expect(within(list).getByText(copy.thisDevice)).toBeDefined()
    expect(within(list).getByText(/São Paulo, Brasil ·/u)).toBeDefined()
    expect(within(list).getAllByText(new RegExp(copy.lastActive, 'u'))).toHaveLength(2)
  })
})

describe('reading the sessions page after page', () => {
  it('asks for the next page as the end of the list comes into view', async () => {
    bringTheEndIntoView()

    const sessions = makeUserSessionsRead(undefined, {
      hasMore: true,
    })

    mount(sessions)

    await screen.findByText('Safari on iOS')

    expect(sessions.onLoadMore).toHaveBeenCalled()
  })

  it.each([
    [
      'while the next page is loading',
      {
        hasMore: true,
        loadingMore: true,
      },
    ],
    [
      'when no page is left',
      {
        hasMore: false,
      },
    ],
    [
      'after the next page failed',
      {
        failedMore: true,
        hasMore: true,
      },
    ],
  ])('asks for nothing as the end comes into view %s', async (_state, more) => {
    bringTheEndIntoView()

    const sessions = makeUserSessionsRead(undefined, more)

    mount(sessions)

    await screen.findByText('Safari on iOS')

    expect(sessions.onLoadMore).not.toHaveBeenCalled()
  })

  it('keeps a control to load more for the keyboard, while more exists', async () => {
    const user = userEvent.setup()
    const sessions = makeUserSessionsRead(undefined, {
      hasMore: true,
    })

    mount(sessions)

    await user.click(
      await screen.findByRole('button', {
        name: copy.loadMore,
      }),
    )

    expect(sessions.onLoadMore).toHaveBeenCalledTimes(1)
  })

  it('says, in a status row, that the next page is loading', async () => {
    mount(
      makeUserSessionsRead(undefined, {
        hasMore: true,
        loadingMore: true,
      }),
    )

    expect(await screen.findByRole('status')).toBeDefined()
    expect(screen.getByText(copy.loadingMore)).toBeDefined()
  })

  it('says the list ended when no page is left', async () => {
    mount()

    expect(await screen.findByText(copy.endReached)).toBeDefined()
    expect(
      screen.queryByRole('button', {
        name: copy.loadMore,
      }),
    ).toBeNull()
  })

  it('keeps the sessions shown when a further page fails, and asks again on retry', async () => {
    const user = userEvent.setup()
    const sessions = makeUserSessionsRead(undefined, {
      failedMore: true,
      hasMore: true,
    })

    mount(sessions)

    expect(await screen.findByText('Safari on iOS')).toBeDefined()
    expect(screen.getByText(copy.moreFailed)).toBeDefined()

    await user.click(
      screen.getByRole('button', {
        name: messages.app.actions.tryAgain,
      }),
    )

    expect(sessions.onLoadMore).toHaveBeenCalledTimes(1)
  })
})

describe('signing sessions out', () => {
  it('leaves the session in use read-only: no options of its own', async () => {
    mount()

    await screen.findByText('Chrome on macOS')

    expect(
      screen.queryByRole('button', {
        name: messages.app.actions.optionsOf.replace('{name}', 'Chrome on macOS'),
      }),
    ).toBeNull()
    expect(
      screen.getByRole('button', {
        name: messages.app.actions.optionsOf.replace('{name}', 'Safari on iOS'),
      }),
    ).toBeDefined()
  })

  it('signs one device out after the confirmation, and says so', async () => {
    const user = userEvent.setup()

    revoke.mockResolvedValue(undefined)

    mount()

    await screen.findByText('Safari on iOS')
    await user.click(await endItem('Safari on iOS'))

    const dialog = await screen.findByRole('alertdialog')

    await user.click(
      within(dialog).getByRole('button', {
        name: copy.end,
      }),
    )

    await vi.waitFor(() => {
      expect(revoke).toHaveBeenCalledWith('ses_00UTbU0Bu02xMA93d06bFB9E')
    })
    expect(toast.success).toHaveBeenCalledWith(copy.ended)
  })

  it('keeps the confirmation open with the refusal when the API says no', async () => {
    const user = userEvent.setup()

    revoke.mockRejectedValue(
      apiFailure(404, 'iam.session_not_found', 'Not found'),
    )

    mount()

    await screen.findByText('Safari on iOS')
    await user.click(await endItem('Safari on iOS'))

    const dialog = await screen.findByRole('alertdialog')

    await user.click(
      within(dialog).getByRole('button', {
        name: copy.end,
      }),
    )

    expect(
      await within(dialog).findByText(messages.iam.errors.session_not_found),
    ).toBeDefined()
    expect(toast.success).not.toHaveBeenCalled()
  })

  it('signs every other session out, and counts them', async () => {
    const user = userEvent.setup()

    revokeOthers.mockResolvedValue({
      revoked: 1,
    })

    mount()

    await screen.findByText('Safari on iOS')
    await user.click(
      screen.getByRole('button', {
        name: copy.others,
      }),
    )

    const dialog = await screen.findByRole('alertdialog')

    await user.click(
      within(dialog).getByRole('button', {
        name: copy.others,
      }),
    )

    await vi.waitFor(() => {
      expect(revokeOthers).toHaveBeenCalledTimes(1)
    })
    expect(toast.success).toHaveBeenCalled()
  })

  it('keeps the confirmation open and reports it when signing the others out failed unexpectedly', async () => {
    const user = userEvent.setup()

    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    revokeOthers.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )

    mount()

    await screen.findByText('Safari on iOS')
    await user.click(
      screen.getByRole('button', {
        name: copy.others,
      }),
    )

    const dialog = await screen.findByRole('alertdialog')

    await user.click(
      within(dialog).getByRole('button', {
        name: copy.others,
      }),
    )

    expect(
      await within(dialog).findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
    expect(console.error).toHaveBeenCalled()
    expect(toast.success).not.toHaveBeenCalled()
  })

  it('names a session with no device it recognised, and leaves out a place it does not know', async () => {
    mount(
      makeUserSessionsRead(
        successOutcome([
          makeUserSession(),
          makeUserSession({
            current: false,
            device: null,
            location: null,
            session_id: 'ses_00UTbU1KN02yuxo5SZDLOhm4',
          }),
        ]),
      ),
    )

    expect(await screen.findByText(copy.unknownDevice)).toBeDefined()
    expect(screen.getAllByText(/·/u)).toHaveLength(1)
  })

  it('shows only the list beside the session in use, and leaves "sign out of other sessions" inert with why @denial-visible', async () => {
    mount(makeUserSessionsRead(successOutcome(makeUserSessions().slice(0, 1))))

    await screen.findByText('Chrome on macOS')

    expect(screen.queryByTestId('list-footer')).toBeNull()
    expect(screen.queryByText(copy.endReached)).toBeNull()
    expect(
      screen
        .getByRole('button', {
          name: copy.others,
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount(
      makeUserSessionsRead(undefined, {
        hasMore: true,
        loadingMore: true,
      }),
    )

    await screen.findByText('Safari on iOS')

    expect(await axe(container)).toHaveNoViolations()
  })

  it('stays on screen, inert, for a person without the permission @denial-visible', () => {
    renderWithProviders(
      <UserSessionList
        audience="__ROLE_APP__"
        onRevokeOtherSessions={revokeOthers}
        onRevokeSession={revoke}
        sessions={makeUserSessionsRead()}
      />,
    )

    expect(
      screen
        .getByRole('button', {
          name: copy.others,
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')
  })
})
