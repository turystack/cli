import { describe, expect, it } from 'vitest'

import type { GeneratedFiles } from '../../../workspace/fs.js'
import { type Features, featuresOf } from '../questions/features.js'
import type { Answers } from '../questions/types.js'
import { generateApiFiles } from './api.js'
import { generateContractFiles } from './contract.js'
import { generateDatabaseFiles } from './database.js'
import { generateIamFiles } from './iam.js'
import { generateInfraFiles } from './infra.js'
import { NOTIFICATION_COPY } from './notification-copy.js'
import { generateWebFiles } from './web.js'
import { copyFor } from './web-copy-conditions.js'
import { generateWebUiSourceFiles } from './web-ui-sources.js'
import { generateWorkersFiles } from './workers.js'
import { generateWorkspaceFiles } from './workspace.js'

const NONE = {
  dependencies: {},
  devDependencies: {},
}

const PROJECT = {
  baseLocale: 'en',
  instance: 54_321,
  locales: [
    'de',
    'en',
    'es',
    'fr',
    'it',
    'pt-br',
  ],
  project: 'acme',
  scope: '@acme',
} as const

const CHANNELS = [
  'email',
  'in_app',
  'whatsapp',
  'realtime',
] as const

type Channel = (typeof CHANNELS)[number]

const TENANCIES = [
  'organizations',
  'workspaces',
  'users',
] as const

/** Every set of channels, from none to all of them. */
const COMBINATIONS: Channel[][] = Array.from(
  {
    length: 2 ** CHANNELS.length,
  },
  (_, mask) =>
    CHANNELS.filter((_channel, index) => Math.floor(mask / 2 ** index) % 2),
)

/** A project that proves no contact by a code: no channel is on by itself. */
function answersOf(
  tenancy: Answers['tenancy'],
  channels: Channel[],
): Partial<Answers> {
  return {
    channels,
    contact: 'both',
    email_code: 'none',
    invite_channels: [
      'link',
    ],
    phone_code: 'none',
    sign_in: [
      'google',
    ],
    tenancy,
  }
}

/** Every package a notice reaches, keyed by path. */
function projectOf(features: Features): GeneratedFiles {
  const audiences = [
    features.has('company') ? 'console' : 'customer',
    'backoffice',
  ]
  const sites = audiences.filter((audience) => audience !== 'customer')
  const contract = generateContractFiles({
    ...PROJECT,
    audiences,
    features,
  })
  const packages: Record<string, GeneratedFiles> = {
    '.': generateWorkspaceFiles({
      accessSecret: 'secret',
      apiName: 'api',
      authAppUrl: 'http://auth.acme.localhost:1356',
      devDependencies: {},
      features,
      instance: 54_321,
      origins: [],
      project: 'acme',
    }),
    'apps/api': {
      ...generateApiFiles({
        ...NONE,
        ...PROJECT,
        audiences,
        features,
        name: 'api',
      }),
      ...contract.api,
    },
    'apps/workers': generateWorkersFiles({
      ...NONE,
      ...PROJECT,
      features,
    }),
    ...Object.fromEntries(
      sites.map((audience) => [
        `apps/${audience}`,
        generateWebFiles({
          ...NONE,
          ...PROJECT,
          apiBaseUrl: 'http://localhost:3000',
          audience,
          domains: [],
          features,
          kind: 'audience',
          name: audience,
        }),
      ]),
    ),
    'domains/iam': {
      ...generateIamFiles({
        ...NONE,
        features,
        scope: '@acme',
      }),
      ...contract.domain,
    },
    infra: generateInfraFiles({
      api: 'api',
      blueprint: 'blueprint',
      domain: '',
      features,
      hosting: 'host',
      migrate: 'pnpm -w run database:migrate',
      project: 'acme',
      region: 'us-east-1',
      seed: 'pnpm -w run database:seed',
      signIn: 'auth',
      sites,
      stages: [
        'prd',
      ],
      workers: 'workers',
    }),
    'packages/database': generateDatabaseFiles({
      ...NONE,
      ...PROJECT,
      databaseName: 'acme',
      features,
    }),
    'packages/web-ui': generateWebUiSourceFiles({
      ...PROJECT,
      features,
    }),
  }

  return Object.fromEntries(
    Object.entries(packages).flatMap(([directory, files]) =>
      Object.entries(files).map(([path, source]) => [
        `${directory}/${path}`,
        source,
      ]),
    ),
  )
}

function pathsLike(files: GeneratedFiles, pattern: RegExp): string[] {
  return Object.keys(files).filter((path) => pattern.test(path))
}

function linesLike(files: GeneratedFiles, pattern: RegExp): string[] {
  // The four tables come from the library together, whatever the channels.
  return Object.entries(files)
    .filter(([path]) => !path.startsWith('packages/database/'))
    .flatMap(([path, source]) =>
      source
        .split('\n')
        .filter((line) => pattern.test(line))
        .map((line) => `${path}: ${line.trim()}`),
    )
}

describe.each(TENANCIES)('the channels of the notices, with %s', (tenancy) => {
  // The customer's app is only its folder: without a company, the backoffice alone has screens.
  const apps =
    tenancy === 'users'
      ? [
          'backoffice',
        ]
      : [
          'backoffice',
          'console',
        ]

  it.each(
    COMBINATIONS.map(
      (channels) =>
        [
          channels.join(' + ') || 'none',
          channels,
        ] as const,
    ),
  )(
    'writes what each channel needs and nothing of the others: %s',
    (_name, channels) => {
      const features = featuresOf(answersOf(tenancy, channels))
      const files = projectOf(features)
      const inApp = channels.includes('in_app')
      const switchable = channels.some((channel) => channel !== 'realtime')
      const chosen = (channel: Channel) => channels.includes(channel)

      expect(
        CHANNELS.filter((channel) => features.has(`notice_${channel}`)),
      ).toEqual(channels)

      // The example notice of the project, sent by the sign-in.
      expect(pathsLike(files, /new-sign-in\.topic\.ts$/u)).toHaveLength(
        channels.length > 0 ? 1 : 0,
      )
      expect(
        files[
          'domains/iam/src/use-cases/session/create-session/create-session.use-case.ts'
        ]?.includes('this.notificationService.send(newSignInTopic, {'),
      ).toBe(channels.length > 0)
      expect(pathsLike(files, /new-sign-in\.email\.tsx$/u)).toHaveLength(
        chosen('email') ? 1 : 0,
      )
      expect(pathsLike(files, /new-sign-in\.whatsapp\.ts$/u)).toHaveLength(
        chosen('whatsapp') ? 1 : 0,
      )

      if (!chosen('whatsapp')) {
        expect(linesLike(files, /whatsapp/iu)).toEqual([])
      }

      if (!chosen('realtime')) {
        expect(linesLike(files, /realtime/iu)).toEqual([])
      }

      // A screen asks by the clock, whatever the channels: the socket is for an app to open.
      expect(
        linesLike(
          files,
          /ticket|websocket_endpoint|new WebSocket|notification\.listen/iu,
        ),
      ).toEqual([])
      expect(
        linesLike(files, /createRealtimeAuthorizerHandler\(/u),
      ).toHaveLength(chosen('realtime') ? 1 : 0)
      expect(pathsLike(files, /read-freshness\.constants\.ts$/u)).toHaveLength(
        inApp ? 1 : 0,
      )
      expect(linesLike(files, /refetchInterval: /u)).toHaveLength(inApp ? 1 : 0)

      // The inbox: its table, its screen, its bell and its E2E in every app.
      for (const pattern of [
        /routes\/_app\/notifications\.tsx$/u,
        /notification-bell\.tsx$/u,
        /e2e\/notifications\.e2e\.test\.ts$/u,
      ]) {
        expect(
          pathsLike(files, pattern)
            .map((path) => path.split('/')[1])
            .sort(),
        ).toEqual(inApp ? apps : [])
      }

      if (!inApp) {
        expect(
          linesLike(
            files,
            /markNotificationRead|NotificationBell|InboxStore|mark_all_read/u,
          ),
        ).toEqual([])
      }

      // The switches, in the settings of the account.
      expect(pathsLike(files, /notification-preferences\.tsx$/u)).toHaveLength(
        switchable ? apps.length : 0,
      )
      expect(pathsLike(files, /notification\.audiences\.ts$/u)).toHaveLength(
        switchable ? 1 : 0,
      )

      if (!switchable) {
        expect(
          linesLike(
            files,
            /notification_?preference|NotificationRoutesModule/iu,
          ),
        ).toEqual([])
      }

      // A switch for each channel chosen, with its words, and no other.
      const words = copyFor(NOTIFICATION_COPY, features).channels ?? {}

      expect(Object.keys(words).sort()).toEqual(
        channels.filter((channel) => channel !== 'realtime').sort(),
      )
    },
  )

  it('keeps the codes and links of the sign-in where the project tells nothing else', () => {
    const files = projectOf(featuresOf(answersOf(tenancy, [])))

    expect(
      files['apps/api/src/modules/platform/notifications.module.ts'],
    ).toContain('NotificationsSenderModule.forRoot(')
    expect(pathsLike(files, /code\.topic\.ts$/u)).toHaveLength(1)
    expect(linesLike(files, /new[-_]sign[-_]?in|newSignIn/iu)).toEqual([])
  })
})
