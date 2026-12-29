import {
  type AgentTarget,
  type ParsedSkillsCliOptions,
  SKILL_IDS,
  type SkillId,
} from './types.js'

function readValue(
  args: string[],
  index: number,
  flag: string,
): [
  string,
  number,
] {
  const current = args[index]
  const inline = current?.slice(flag.length + 1)

  if (inline) {
    return [
      inline,
      index,
    ]
  }

  const next = args[index + 1]

  const missingValue = next ? next.startsWith('--') : true

  if (missingValue) {
    throw new Error(`${flag} requires a value`)
  }

  return [
    next,
    index + 1,
  ]
}

function parseSkillList(value: string): SkillId[] {
  const entries = value
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)

  if (entries.length === 0) {
    throw new Error('--skills requires at least one skill')
  }

  const skills: SkillId[] = []

  for (const entry of entries) {
    const knownSkill = SKILL_IDS.includes(entry as SkillId)

    if (!knownSkill) {
      throw new Error(`--skills must be ${SKILL_IDS.join(', ')}`)
    }

    const skill = entry as SkillId

    const alreadyListed = skills.includes(skill)

    if (!alreadyListed) {
      skills.push(skill)
    }
  }

  return skills
}

function addAgent(options: ParsedSkillsCliOptions, agent: AgentTarget): void {
  const agents = options.agents ?? []

  const alreadyAdded = agents.includes(agent)

  if (!alreadyAdded) {
    agents.push(agent)
  }

  options.agents = agents
}

export function parseSkillsArgs(args: string[]): ParsedSkillsCliOptions {
  const positional: string[] = []
  const options: ParsedSkillsCliOptions = {
    help: false,
    version: false,
    yes: false,
  }

  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index]

    const isFlag = argument.startsWith('--')

    if (!isFlag) {
      positional.push(argument)
      continue
    }

    if (argument === '--help') {
      options.help = true
      continue
    }

    if (argument === '--version') {
      options.version = true
      continue
    }

    if (argument === '--yes') {
      options.yes = true
      continue
    }

    if (argument === '--claude') {
      addAgent(options, 'claude')
      continue
    }

    if (argument === '--codex') {
      addAgent(options, 'codex')
      continue
    }

    const skillsFlag =
      argument === '--skills' ? true : argument.startsWith('--skills=')

    if (skillsFlag) {
      const [value, nextIndex] = readValue(args, index, '--skills')
      options.skills = parseSkillList(value)
      index = nextIndex
      continue
    }

    const localRootFlag =
      argument === '--local-root' ? true : argument.startsWith('--local-root=')

    if (localRootFlag) {
      const [value, nextIndex] = readValue(args, index, '--local-root')
      options.localRoot = value
      index = nextIndex
      continue
    }

    throw new Error(`Unknown option: ${argument}`)
  }

  options.command = positional[0]

  return options
}
