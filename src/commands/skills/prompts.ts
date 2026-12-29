import { cancel, intro, isCancel, multiselect } from '@clack/prompts'

import {
  type AgentTarget,
  type ParsedSkillsCliOptions,
  SKILL_IDS,
  type SkillId,
  type SkillsOptions,
} from './types.js'

const ALL_AGENTS: AgentTarget[] = [
  'claude',
  'codex',
]

export class SkillsPromptCancelledError extends Error {
  constructor() {
    super('Operation cancelled')
    this.name = 'SkillsPromptCancelledError'
  }
}

function unwrapPrompt<T>(value: T | symbol): T {
  const cancelled = isCancel(value)

  if (cancelled) {
    cancel('Skill installation cancelled.')
    throw new SkillsPromptCancelledError()
  }

  return value
}

export async function completeSkillsOptions(
  parsed: ParsedSkillsCliOptions,
  workingDirectory: string,
): Promise<SkillsOptions> {
  const resolved: SkillsOptions = {
    agents: parsed.agents ?? [],
    localRoot: parsed.localRoot,
    skills: parsed.skills ?? [],
    workingDirectory,
  }

  if (parsed.yes) {
    return {
      ...resolved,
      agents: resolved.agents.length > 0 ? resolved.agents : ALL_AGENTS,
      skills: resolved.skills.length > 0 ? resolved.skills : SKILL_IDS,
    }
  }

  intro('@turystack/cli skills')

  if (resolved.skills.length === 0) {
    resolved.skills = unwrapPrompt(
      await multiselect<SkillId>({
        initialValues: [
          ...SKILL_IDS,
        ],
        message: 'Which skills should be installed?',
        options: [
          {
            hint: 'the entry point: bootstrap the project from its design, then implement, audit or hunt',
            label: 'Project harness',
            value: 'harness',
          },
          {
            hint: 'a new feature: its problem, its cause and the cases nobody raised',
            label: 'Product discovery',
            value: 'product-discovery',
          },
          {
            hint: 'per task: context, gates and the delivery report',
            label: 'Delivery harness',
            value: 'proof-mode',
          },
          {
            hint: 'the law that survives a change of stack — read first',
            label: 'Architecture constitution',
            value: 'architecture',
          },
          {
            hint: 'what becomes a table, how tables relate, tenancy — and the IAM model',
            label: 'Modeling',
            value: 'modeling',
          },
          {
            hint: 'layers, use-cases, adapters, events, security',
            label: 'Backend pattern',
            value: 'backend',
          },
          {
            hint: 'routes, app shell, client state, responsive density',
            label: 'Frontend pattern',
            value: 'frontend',
          },
          {
            hint: 'how to write each UI primitive component',
            label: 'Frontend primitives pattern',
            value: 'frontend-primitives',
          },
          {
            hint: 'what a good screen looks like, with captures of real ones',
            label: 'UX pattern',
            value: 'ux',
          },
          {
            hint: 'how the blueprint is written — Docs tabs, Board and Design pages, PT-BR prose with English names',
            label: 'Blueprint',
            value: 'blueprint',
          },
          {
            hint: 'how a finished delivery is reviewed, once',
            label: 'Code review',
            value: 'code-review',
          },
        ],
      }),
    )
  }

  if (resolved.agents.length === 0) {
    resolved.agents = unwrapPrompt(
      await multiselect<AgentTarget>({
        initialValues: [
          'claude',
        ],
        message: 'Where should they be installed?',
        options: [
          {
            hint: '.claude/skills',
            label: 'Claude Code',
            value: 'claude',
          },
          {
            hint: '.codex/skills',
            label: 'Codex',
            value: 'codex',
          },
        ],
      }),
    )
  }

  return resolved
}
