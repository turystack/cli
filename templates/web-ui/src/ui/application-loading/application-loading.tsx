import { Loaded } from '@turystack/react-ui'

function ignore() {
  return undefined
}

function renderNothing() {
  return null
}

/** The loading state of a part of the screen that waits for no read of its own: the permissions are on their way. */
export function ApplicationLoading() {
  return (
    <Loaded
      outcome={{
        retry: ignore,
        status: 'pending',
      }}
    >
      {renderNothing}
    </Loaded>
  )
}
