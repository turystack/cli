import { describe, expect, it } from 'vitest'

import { featuresOf } from '../questions/features.js'
import type { Answers } from '../questions/types.js'
import {
  generatePagePermissionsFiles,
  PAGE_PERMISSIONS_FILE,
  pagePermissionsOf,
} from './page-permissions.js'
import { shippedPermissionKeysOf } from './web-iam-copy.js'
import { railOf } from './web-screens.js'

const PROJECTS: [
  string,
  Partial<Answers>,
][] = [
  [
    'organizations',
    {
      tenancy: 'organizations',
    },
  ],
  [
    'organizations let in by the platform',
    {
      organization_entry: 'invite',
      tenancy: 'organizations',
    },
  ],
  [
    'organizations with no history and no notice',
    {
      audit: 'no',
      channels: [],
      tenancy: 'organizations',
    },
  ],
  [
    'workspaces',
    {
      tenancy: 'workspaces',
    },
  ],
  [
    'people',
    {
      tenancy: 'users',
    },
  ],
  [
    'people with no history',
    {
      audit: 'no',
      tenancy: 'users',
    },
  ],
  [
    'people the team registers',
    {
      app_details: {
        customer: {
          access: 'private',
          people: 'customer',
          platform: 'web',
        },
      },
      apps: [
        'customer',
        'backoffice',
      ],
      customer_entry: 'team',
      tenancy: 'users',
    },
  ],
]

const APPS = [
  'backoffice',
  'console',
]

/** Permissions of the person's own account and of the shell around every page: no page asks for them. */
const OUTSIDE_PAGES =
  /^(?:\w+:(?:profile|session|notification_preference)|console:(?:organization|workspace))\./u

describe.each(PROJECTS)('the pages of a project of %s', (_name, answers) => {
  const features = featuresOf(answers)
  const listed = APPS.filter(
    (app) => app === 'backoffice' || features.has('company'),
  ).flatMap((app) => Object.values(pagePermissionsOf(app, features)).flat())
  const shipped: string[] = shippedPermissionKeysOf(features)

  it('ask only for permissions the project ships', () => {
    expect(listed.filter((key) => !shipped.includes(key))).toEqual([])
  })

  it('leave no permission of the project out of every page', () => {
    expect(
      shipped.filter(
        (key) =>
          APPS.some((app) => key.startsWith(`${app}:`)) &&
          !OUTSIDE_PAGES.test(key) &&
          !listed.includes(key),
      ),
    ).toEqual([])
  })

  it('are listed for every entry of the rail but the home', () => {
    for (const app of APPS) {
      const addresses = railOf(app, features)
        .flatMap((section) => section.pages)
        .map((page) => page.to)
        .filter((address) => address !== '/')

      if (app === 'console' && !features.has('company')) {
        continue
      }

      expect(Object.keys(pagePermissionsOf(app, features))).toEqual(
        expect.arrayContaining(addresses),
      )
    }
  })
})

describe('generatePagePermissionsFiles', () => {
  it('writes the keys in full, which a search for a permission finds', () => {
    const file = generatePagePermissionsFiles(
      'console',
      featuresOf({
        tenancy: 'organizations',
      }),
    )[PAGE_PERMISSIONS_FILE]

    expect(file).toContain("'/settings/members': [")
    expect(file).toContain("'console:member.read',")
  })

  it('writes nothing for an app whose only page is the home', () => {
    expect(
      generatePagePermissionsFiles(
        'partner',
        featuresOf({
          tenancy: 'organizations',
        }),
      ),
    ).toEqual({})
  })
})
