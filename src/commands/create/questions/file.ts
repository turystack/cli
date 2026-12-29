import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import { exists } from '../../../workspace/fs.js'
import { parseAnswers, viewOf } from './answers.js'
import type { Answers, AppDetail } from './types.js'

/** Where a repository keeps what `create` was answered; `add` and the agent read it. */
export const ANSWERS_FILE = '.turystack/create.json'

/** The language of the conversation stays too: `add` asks in it. */
export function answersFileOf(answers: Partial<Answers>): string {
  return `${JSON.stringify(answers, null, 2)}\n`
}

export async function readAnswers(root: string): Promise<Partial<Answers>> {
  const file = resolve(root, ANSWERS_FILE)
  const kept = await exists(file)

  if (!kept) {
    throw new Error(
      `${ANSWERS_FILE} is missing: it says what this repository was created with.`,
    )
  }

  return parseAnswers(await readFile(file, 'utf8'))
}

/** The app `add audience` wrote, as if `create` had been asked for it. */
export async function recordApp(
  root: string,
  name: string,
  detail: AppDetail,
): Promise<void> {
  const answers = await readAnswers(root)
  const view = viewOf(answers)
  // `customer` is one of the apps `create` offers by name; the others are typed.
  const list = name === 'customer' ? 'apps' : 'other_apps'

  await writeFile(
    resolve(root, ANSWERS_FILE),
    answersFileOf({
      ...answers,
      app_details: {
        ...answers.app_details,
        [name]: detail,
      },
      [list]: [
        ...new Set([
          ...view.get(list),
          name,
        ]),
      ],
    }),
    'utf8',
  )
}
