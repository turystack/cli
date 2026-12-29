import type { Answers } from './questions/types.js'

export type CreateWorkspaceOptions = {
  /** Every question that applies, answered. */
  answers: Partial<Answers>
  localRoot?: string
  workingDirectory: string
}

export type ParsedCreateOptions = {
  /** What the flags already answer; the prompts skip these questions. */
  given: Partial<Answers>
  /** `--answers`: a JSON file with one key per question; nothing is asked. */
  answersFile?: string
  localRoot?: string
  yes: boolean
}
