export type AgentTarget = 'claude' | 'codex'

/** Every skill, in the order they are offered; `create` installs them all. */
export const SKILL_IDS = [
  'harness',
  'product-discovery',
  'proof-mode',
  'architecture',
  'modeling',
  'backend',
  'frontend',
  'frontend-primitives',
  'ux',
  'blueprint',
  'code-review',
] as const

export type SkillId = (typeof SKILL_IDS)[number]

export type ParsedSkillsCliOptions = {
  agents?: AgentTarget[]
  command?: string
  help: boolean
  localRoot?: string
  skills?: SkillId[]
  version: boolean
  yes: boolean
}

export type SkillsOptions = {
  agents: AgentTarget[]
  /**
   * Whether this run owns the end of the session's output.
   *
   * `turystack create` installs the skills as its last step and prints its own
   * closing line afterwards, so it asks for the summary without the sign-off.
   */
  closing?: boolean
  workingDirectory: string
  localRoot?: string
  skills: readonly SkillId[]
}

export type InstalledSkill = {
  agent: AgentTarget
  files: number
  skill: SkillId
  target: string
}
