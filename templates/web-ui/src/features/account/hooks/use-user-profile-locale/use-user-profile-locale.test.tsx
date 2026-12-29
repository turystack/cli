import { act, waitFor } from '@testing-library/react'
import {
  apiFailure,
  renderHookWithProviders,
} from '@turystack/react-testing'
import { toast } from '@turystack/react-ui'
import { useLocale } from 'use-intl'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  useUserProfileLocale,
  useUserProfileLocaleChange,
} from '@/features/account/hooks/use-user-profile-locale/use-user-profile-locale.js'
import {
  type ApplicationLocale,
  applicationBaseLocale,
  applicationLocales,
} from '@/support/application-locales/application-locales.constants.js'
import { reportError } from '@/support/report-error/report-error.js'
import { testCatalog } from '@/support/test/messages.js'

vi.mock('@/support/report-error/report-error.js', () => ({
  reportError: vi.fn(),
}))

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
  },
}))

const base = applicationBaseLocale
const other =
  applicationLocales.find((locale) => locale !== applicationBaseLocale) ??
  applicationBaseLocale

type PendingSave = {
  locale: ApplicationLocale
  promise: Promise<void>
  reject: (error: unknown) => void
  resolve: () => void
}

let saves: PendingSave[] = []
/** Every load of messages a switch started, to wait on until each settles. */
let loads: {
  loading: Promise<unknown>
  locale: string
}[] = []
/** The loads a test holds back, as a slow network would, until it releases them. */
const heldLoads = new Map<string, Promise<void>>()

function save(locale: ApplicationLocale) {
  let resolve: () => void = () => undefined
  let reject: (error: unknown) => void = () => undefined
  const promise = new Promise<void>((resolveSave, rejectSave) => {
    resolve = resolveSave
    reject = rejectSave
  })

  saves.push({
    locale,
    promise,
    reject,
    resolve,
  })

  return promise
}

/** Holds the next load of a locale's messages back; the returned call lets it finish. */
function holdLoad(locale: ApplicationLocale): () => void {
  let release: () => void = () => undefined

  heldLoads.set(
    locale,
    new Promise<void>((resolve) => {
      release = resolve
    }),
  )

  return release
}

/** The loads started so far, of one locale or of all. */
function loadsOf(locale?: ApplicationLocale): Promise<unknown>[] {
  return loads
    .filter((started) => locale === undefined || started.locale === locale)
    .map((started) => started.loading)
}

/**
 * Waits until each promise has settled, with React's updates applied. The
 * code under test attached its own handlers first, so they have run by then.
 */
async function settled(...promises: Promise<unknown>[]): Promise<void> {
  await act(async () => {
    await Promise.allSettled(promises)
  })
}

beforeEach(() => {
  saves = []
  loads = []
  heldLoads.clear()

  const load = testCatalog.loadMessages

  vi.spyOn(testCatalog, 'loadMessages').mockImplementation((locale) => {
    const loading = (async () => {
      const messages = await load(locale)

      await heldLoads.get(locale)

      return messages
    })()

    loads.push({
      loading,
      locale,
    })

    return loading
  })
})

type Profile = {
  saved: string | undefined
}

/** `saved` is the locale the app's profile read holds; `undefined` before it lands. */
function mount(saved: string | undefined = undefined) {
  return renderHookWithProviders(
    ({ saved: held }: Profile) => {
      useUserProfileLocale(held)

      return {
        locale: useLocale(),
        switcher: useUserProfileLocaleChange({
          onSave: save,
          saved: held,
        }),
      }
    },
    {
      initialProps: {
        saved,
      },
    },
  )
}

function stored(): string | null {
  return window.localStorage.getItem('locale')
}

describe('the locale a person picks', () => {
  it('saves nothing on a cleared choice', async () => {
    const { result } = mount()

    act(() => {
      void result.current.switcher.change(null)
    })
    await settled(...loadsOf())

    expect(saves).toHaveLength(0)
    expect(result.current.switcher.refused).toBeUndefined()
  })

  it('adopts the profile locale when the person has not switched', async () => {
    const { rerender, result } = mount()

    rerender({
      saved: other,
    })

    await waitFor(() => expect(result.current.locale).toBe(other))
  })

  /**
   * The profile read left before the switch, carrying the old locale. If it
   * lands after the switch it must not undo it.
   */
  it('keeps the switch when a profile read from before it lands afterwards', async () => {
    const { rerender, result } = mount()

    act(() => {
      void result.current.switcher.change(other)
    })
    await waitFor(() => expect(result.current.locale).toBe(other))
    await waitFor(() => expect(saves).toHaveLength(1))

    rerender({
      saved: base,
    })
    await settled(...loadsOf())
    expect(result.current.locale).toBe(other)

    act(() => saves[0]?.resolve())
    await settled(...saves.map((pending) => pending.promise), ...loadsOf())
    expect(result.current.locale).toBe(other)
    expect(stored()).toBe(other)
  })

  it('ends on the last of two quick switches, even when the first loads last', async () => {
    const { result } = mount(base)
    const releaseOther = holdLoad(other)

    act(() => {
      void result.current.switcher.change(other)
    })
    act(() => {
      void result.current.switcher.change(base)
    })

    await waitFor(() => expect(saves).toHaveLength(2))
    expect(saves.map((pending) => pending.locale)).toEqual([
      other,
      base,
    ])
    act(() => saves[0]?.resolve())
    act(() => saves[1]?.resolve())
    await settled(...loadsOf(base))

    releaseOther()
    await settled(...saves.map((pending) => pending.promise), ...loadsOf())
    expect(result.current.locale).toBe(base)
    expect(stored()).toBe(base)
  })

  it('goes back to the saved locale, and says so, when the save fails', async () => {
    const failure = apiFailure(500, 'INTERNAL_SERVER_ERROR', 'Failure')
    const { result } = mount(base)

    act(() => {
      void result.current.switcher.change(other)
    })
    await waitFor(() => expect(result.current.locale).toBe(other))
    await waitFor(() => expect(saves).toHaveLength(1))

    act(() => saves[0]?.reject(failure))

    await waitFor(() => expect(result.current.locale).toBe(base))
    expect(stored()).toBe(base)
    expect(toast.error).toHaveBeenCalledTimes(1)
    expect(reportError).toHaveBeenCalledWith(failure)
  })

  it('leaves a failure alone once a later choice superseded it', async () => {
    const failure = apiFailure(500, 'INTERNAL_SERVER_ERROR', 'Failure')
    const { result } = mount(base)

    act(() => {
      void result.current.switcher.change(other)
    })
    act(() => {
      void result.current.switcher.change(base)
    })
    await waitFor(() => expect(saves).toHaveLength(2))

    act(() => saves[0]?.reject(failure))
    await settled(...saves.slice(0, 1).map((pending) => pending.promise))

    expect(toast.error).not.toHaveBeenCalled()
    expect(reportError).not.toHaveBeenCalled()
  })

  it('shows the refusal next to the switch when the API refuses the save', async () => {
    const { result } = mount(base)

    act(() => {
      void result.current.switcher.change(other)
    })
    await waitFor(() => expect(saves).toHaveLength(1))

    act(() =>
      saves[0]?.reject(
        apiFailure(400, 'validation.invalid_payload', 'Invalid payload'),
      ),
    )

    await waitFor(() => expect(result.current.switcher.refused).toBeDefined())
    await waitFor(() => expect(result.current.locale).toBe(base))
    expect(stored()).toBe(base)
    expect(toast.error).not.toHaveBeenCalled()
  })
})
