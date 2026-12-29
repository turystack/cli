export type ApplicationRootErrorProps = {
  error: unknown // what broke the render
  reset: () => void // renders the tree again
}
