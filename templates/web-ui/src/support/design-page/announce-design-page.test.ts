import { describe, expect, it, vi } from 'vitest'

import { announceDesignPage } from '@/support/design-page/announce-design-page.js'

describe('announceDesignPage', () => {
  it('tells the frame every page the router lands on, by its address', () => {
    const listeners: (() => void)[] = []
    const post = vi.spyOn(window.parent, 'postMessage')

    announceDesignPage({
      subscribe: (_event, listener) => listeners.push(listener),
    })
    window.history.replaceState(null, '', '/settings/members?page=2')
    listeners.forEach((listener) => {
      listener()
    })

    expect(post).toHaveBeenCalledWith(
      {
        type: 'turystack:design-page',
        url: `${location.origin}/settings/members?page=2`,
      },
      '*',
    )
  })
})
