import type { EmptyStateProps } from '@turystack/react-ui'

export type ApplicationReadFailureProps = {
  error: unknown // what the read failed with; its code picks the words
  onRetry: () => void // asks for the read again
  size?: EmptyStateProps['size'] // how much room the card takes; default sm
}
