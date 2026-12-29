import { describe, expect, it } from 'vitest'

import {
  AUDIENCE_MODULES_MARKER,
  apiModuleOf,
  MODULES_MARKER,
  ORCHESTRATION_MODULE,
  registerModule,
  registersModule,
  renderAudienceModule,
  renderPlatformModule,
} from './api-modules.js'

const ROOT = `import { Module } from '@nestjs/common'

import { ConsoleAudienceModule } from '@/modules/audiences/console.module.js'
import { IamDomainModule } from '@/modules/domains/iam.module.js'
import { StoragePlatformModule } from '@/modules/platform/storage.module.js'

@Module({
  imports: [
    ConsoleAudienceModule,
    // turystack:audience-modules
    IamDomainModule,
    StoragePlatformModule,
    // turystack:modules
  ],
})
export class AppModule {}
`

function registered(
  ...input: Parameters<typeof registerModule>
): string | undefined {
  const edit = registerModule(...input)

  return 'source' in edit ? edit.source : undefined
}

describe('a module of the API', () => {
  it('is named by its folder', () => {
    expect(apiModuleOf('audiences', 'partner-portal')).toEqual({
      className: 'PartnerPortalAudienceModule',
      file: 'src/modules/audiences/partner-portal.module.ts',
      specifier: '@/modules/audiences/partner-portal.module.js',
    })
    expect(apiModuleOf('domains', 'iam').className).toBe('IamDomainModule')
    expect(apiModuleOf('platform', 'oauth').className).toBe(
      'OAuthPlatformModule',
    )
    expect(ORCHESTRATION_MODULE.className).toBe('OrchestrationModule')
  })

  it('registers the controllers of its audience, and only them', () => {
    const module = renderAudienceModule('partner', [
      [
        'ProfilePartnerController',
        'partner/iam/profile/profile.controller',
      ],
    ])

    expect(module).toContain(
      "import { ProfilePartnerController } from '@/controllers/partner/iam/profile/profile.controller.js'",
    )
    expect(module).toContain('    ProfilePartnerController,\n')
    expect(module).toContain('export class PartnerAudienceModule {}')
  })

  it('configures one library', () => {
    expect(
      renderPlatformModule(
        'cache',
        [
          "import { CacheModule } from '@turystack/nestjs-cache'",
        ],
        '    CacheModule.register(),',
      ),
    ).toContain('export class CachePlatformModule {}')
  })
})

describe('the root module', () => {
  it('takes one more in the order of its imports, above the marker', () => {
    const source = registered(
      ROOT,
      apiModuleOf('platform', 'cache'),
      MODULES_MARKER,
    )

    expect(source).toContain(
      "iam.module.js'\nimport { CachePlatformModule } from '@/modules/platform/cache.module.js'\nimport { StoragePlatformModule }",
    )
    expect(source).toContain(
      '    CachePlatformModule,\n    // turystack:modules',
    )
  })

  it('takes one after the last import', () => {
    expect(
      registered(ROOT, apiModuleOf('platform', 'z-index'), MODULES_MARKER),
    ).toContain(
      "storage.module.js'\nimport { ZIndexPlatformModule } from '@/modules/platform/z-index.module.js'\n\n@Module",
    )
  })

  it('takes an audience among the audiences, before the routes of the libraries', () => {
    expect(
      registered(
        ROOT,
        apiModuleOf('audiences', 'partner'),
        AUDIENCE_MODULES_MARKER,
      ),
    ).toContain('    PartnerAudienceModule,\n    // turystack:audience-modules')
  })

  it('is left as it is when the module is already there', () => {
    const module = apiModuleOf('domains', 'iam')

    expect(registersModule(ROOT, module)).toBe(true)
    expect(registered(ROOT, module, MODULES_MARKER)).toBe(ROOT)
  })

  it('says what is missing', () => {
    expect(
      registerModule(
        ROOT.replace('// turystack:modules', ''),
        apiModuleOf('platform', 'cache'),
        MODULES_MARKER,
      ),
    ).toMatchObject({
      problem: expect.stringContaining('turystack:modules'),
    })
    expect(
      registerModule(
        '@Module({\n  imports: [\n    // turystack:modules\n  ],\n})\n',
        apiModuleOf('platform', 'cache'),
        MODULES_MARKER,
      ),
    ).toMatchObject({
      problem: expect.stringContaining('@/modules/'),
    })
  })
})
