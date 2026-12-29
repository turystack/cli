export type AddFlowOptions = {
  /** What the action is about: the aggregate, kebab-case (`order`). */
  context: string
  install: boolean
  localRoot?: string
  /** The operations the flow runs, in order, each as `<domain>/<operation>`. */
  calls: string[]
  /** The action, kebab-case, a verb first (`place-order`). */
  operation: string
  workingDirectory: string
}

export type ParsedAddFlowOptions = Omit<AddFlowOptions, 'workingDirectory'>
