import type { ParsedAddDynamodbOptions } from './types.js'

/**
 * `turystack add dynamodb [--skip-install]`: no name to ask for — there is
 * one DynamoDB per repository — so no prompt either; `--yes` is accepted and
 * changes nothing.
 */
export function parseAddDynamodbArgs(args: string[]): ParsedAddDynamodbOptions {
  const unexpected = args
    .slice(2)
    .find((argument) => !argument.startsWith('--'))

  if (unexpected) {
    throw new Error(
      `turystack add dynamodb takes no name (got "${unexpected}"): the repository has one DynamoDB`,
    )
  }

  return {
    install: !args.includes('--skip-install'),
  }
}
