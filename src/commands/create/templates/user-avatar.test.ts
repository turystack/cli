import { describe, expect, it } from 'vitest'

import { databaseSchemaOf } from '../../../workspace/database-schema.js'
import { SUPPORTED_LOCALES } from '../../../workspace/locales.js'
import {
  API_PACKAGE,
  IAM_PACKAGE,
  STORAGE_PEERS,
  WORKERS_PACKAGE,
} from '../dependencies.js'
import { featuresOf } from '../questions/features.js'
import { generateApiFiles, STORAGE_AVATAR_MARKER } from './api.js'
import { generateContractFiles, routeContractPath } from './contract.js'
import { generateDatabaseFiles } from './database.js'
import { generateIamFiles } from './iam.js'
import { generateWebFiles } from './web.js'
import { generateWebUiSourceFiles } from './web-ui-sources.js'

const NONE = {
  dependencies: {},
  devDependencies: {},
}

const TENANCIES = [
  {
    audiences: [
      'customer',
      'backoffice',
    ],
    tenancy: 'users',
  },
  {
    audiences: [
      'console',
      'backoffice',
    ],
    tenancy: 'organizations',
  },
  {
    audiences: [
      'console',
      'backoffice',
    ],
    tenancy: 'workspaces',
  },
] as const

describe.each(TENANCIES)(
  'the photo of a person, tenancy $tenancy',
  ({ audiences, tenancy }) => {
    const features = featuresOf({
      tenancy,
    })
    const api = {
      ...generateApiFiles({
        ...NONE,
        audiences: [
          ...audiences,
        ],
        baseLocale: 'en',
        features,
        instance: 54_321,
        locales: SUPPORTED_LOCALES,
        name: 'api',
        project: 'acme',
        scope: '@acme',
      }),
      ...generateContractFiles({
        audiences: [
          ...audiences,
        ],
        features,
        locales: SUPPORTED_LOCALES,
        project: 'acme',
        scope: '@acme',
      }).api,
    }
    const iam = generateIamFiles({
      ...NONE,
      features,
      scope: '@acme',
    })

    it('has a nullable column, which the profile answers', () => {
      const database = generateDatabaseFiles({
        ...NONE,
        baseLocale: 'en',
        databaseName: 'acme',
        features,
        project: 'acme',
        scope: '@acme',
      })

      expect(databaseSchemaOf(database)).toContain(
        '      avatar_url: schema.text(),\n',
      )
      expect(iam['src/entities/user/user.schema.ts']).toContain(
        'avatar_url: z.url().nullable()',
      )
      expect(
        iam['src/use-cases/user/get-user-profile/get-user-profile.use-case.ts'],
      ).toContain('avatar_url')
    })

    it('is signed on every audience with a profile, by the key of its profile write', () => {
      const contexts = api['src/storage/storage.contexts.ts'] ?? ''

      for (const audience of audiences) {
        expect(contexts).toContain(
          `      ${audience}: PERMISSION.${audience}.profile.update,\n`,
        )
      }

      expect(contexts).toContain(STORAGE_AVATAR_MARKER)
      expect(api['src/contract/contract.ts']).toContain(
        '    ...storageRoutes(storageContexts),',
      )
      expect(api['src/modules/platform/storage.module.ts']).toContain(
        'StorageModule.register(',
      )
    })

    it('is written by the profile: a key of an upload, or null', () => {
      for (const audience of audiences) {
        const contract = api[routeContractPath(audience, 'profile')] ?? ''
        const controller =
          api[
            routeContractPath(audience, 'profile').replace(
              '.contract.ts',
              '.ts',
            )
          ] ?? ''

        expect(contract).toContain(
          'avatar_url: userAvatarUploadSchema.nullable().optional()',
        )
        expect(contract).toContain('StorageObjectNotFoundError')
        expect(controller).toContain('avatar_upload_key: body.avatar_url')
        expect(controller).toContain(
          'this.updateUserProfileOrchestrator.execute',
        )
      }

      expect(iam['src/index.ts']).toContain('UpdateUserProfileOrchestrator')
      expect(iam['src/index.ts']).toContain('userAvatarUploadSchema')
    })

    it('is sent, read by its address and removed in the E2E suite of each audience', () => {
      for (const audience of audiences) {
        expect(
          api[`e2e/${audience}/iam/profile.e2e.test.ts`],
          audience,
        ).toContain(`@${audience}.signUploadUrl:default`)
      }

      expect(api['e2e/support/storage.ts']).toContain('storage:sign-upload')
    })

    it('is shown, sent and removed on the screens of every app', () => {
      const pieces = generateWebUiSourceFiles({
        baseLocale: 'en',
        features,
        locales: SUPPORTED_LOCALES,
        scope: '@acme',
      })

      expect(
        pieces[
          'src/features/account/components/user-details-card/user-details-card.tsx'
        ],
      ).toContain('<UserAvatarSetting')
      expect(
        pieces[
          'src/features/account/components/user-account-menu/user-account-menu.tsx'
        ],
      ).toContain('avatarSrc: profile?.user.avatar_url')

      for (const audience of audiences) {
        const app = generateWebFiles({
          ...NONE,
          apiBaseUrl: 'http://localhost:3000',
          audience,
          baseLocale: 'en',
          domains: [],
          features,
          kind: 'audience',
          locales: SUPPORTED_LOCALES,
          name: audience,
          project: 'acme',
          scope: '@acme',
        })

        expect(app['src/layouts/app-layout/app-layout.tsx']).toContain(
          'avatarUpload={avatarUpload}',
        )
        expect(app['e2e/index.e2e.test.ts']).toContain(
          'iam.profile.photo.removed',
        )

        for (const locale of SUPPORTED_LOCALES) {
          expect(app[`src/i18n/${locale}/storage/index.ts`], locale).toContain(
            'object_not_found',
          )
          expect(app[`src/i18n/${locale}/iam/index.ts`], locale).toContain(
            'removeDescription',
          )
        }
      }
    })
  },
)

describe('the packages that take a file', () => {
  it('declare the storage library with its peers; the workers, which take none, do not', () => {
    for (const set of [
      API_PACKAGE,
      IAM_PACKAGE,
    ]) {
      expect(set.turystack).toContain('@turystack/nestjs-storage')
      expect(set.dependencies).toMatchObject(STORAGE_PEERS)
    }

    expect(WORKERS_PACKAGE.turystack).not.toContain('@turystack/nestjs-storage')
  })
})
