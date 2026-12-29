import { describe, expect, it } from 'vitest'

import {
  audiencesOf,
  createNextSteps,
  PRODUCT_APPS,
  productAppsOf,
} from './create-workspace.js'
import { DEFAULT_FEATURES, featuresOf } from './questions/features.js'

describe('createNextSteps', () => {
  it('starts at the database when the repository is installed', () => {
    expect(createNextSteps('acme', true)).toMatch(
      /^cd acme && pnpm docker:up && pnpm build/u,
    )
  })

  /**
   * `pnpm build` is what writes the SDK, and it needs the install first; the
   * workflows are rendered by the generator the install brings.
   */
  it('installs first when it skipped the install', () => {
    expect(createNextSteps('acme', false)).toMatch(
      /^cd acme && pnpm install && pnpm pipeline:generate && pnpm docker:up && pnpm build/u,
    )
  })
})

describe('PRODUCT_APPS', () => {
  /** The organization's app and the operator's; the end customer's is not born (roadmap 31, item 18). */
  it('writes the console and the backoffice, and no customer app', () => {
    expect(PRODUCT_APPS.map((app) => app.name)).toEqual([
      'console',
      'backoffice',
    ])
  })

  it('writes the backoffice alone where the data belongs to the person', () => {
    const people = featuresOf({
      tenancy: 'users',
    })

    expect(productAppsOf(people).map((app) => app.name)).toEqual([
      'backoffice',
    ])
  })
})

describe('audiencesOf', () => {
  it('serves the customer in the API where there is no company, their app written or not', () => {
    const people = featuresOf({
      tenancy: 'users',
    })

    expect(audiencesOf(people)).toEqual([
      'customer',
      'backoffice',
    ])
    expect(audiencesOf(DEFAULT_FEATURES)).toEqual([
      'console',
      'backoffice',
    ])
  })
})
