/** The part of a TanStack router the announcement listens to. */
export type DesignPageRouter = {
  subscribe: (event: 'onResolved', listener: () => void) => unknown
}

/**
 * In the blueprint's Design an app runs in a frame: each page it lands on is
 * told to the frame's owner, so switching a scenario reloads that page, never
 * the app's root. The app decides when — in development, inside a frame — and
 * calls this once, where its router is created.
 */
export function announceDesignPage(router: DesignPageRouter): void {
  router.subscribe('onResolved', () => {
    window.parent.postMessage(
      {
        type: 'turystack:design-page',
        url: location.href,
      },
      '*',
    )
  })
}
