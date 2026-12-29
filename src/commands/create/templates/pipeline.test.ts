import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { insertBefore } from '../../../workspace/markers.js'
import { DEFAULT_FEATURES } from '../questions/features.js'
import {
  declarePipelineService,
  generatePipelineFiles,
  PIPELINE_APPS_MARKER,
  PIPELINE_DOMAINS_MARKER,
  PIPELINE_PACKAGES_MARKER,
  pipelineAppEntry,
  pipelineDomainEntry,
} from './pipeline.js'

const directories: string[] = []

afterEach(async () => {
  for (const directory of directories.splice(0)) {
    await rm(directory, {
      force: true,
      recursive: true,
    })
  }
})

function declaration(): string {
  return (
    generatePipelineFiles({
      apps: [
        {
          kind: 'api',
          name: 'api',
        },
        {
          kind: 'docs',
          name: 'blueprint',
        },
      ],
      domains: [
        {
          name: 'iam',
        },
      ],
      features: DEFAULT_FEATURES,
      packages: [
        {
          name: 'theme',
          unitTests: false,
        },
        {
          name: 'web-ui',
          unitTests: true,
        },
      ],
      project: 'acme',
    })['pipeline.ts'] ?? ''
  )
}

describe('generatePipelineFiles', () => {
  it('declares every project it is given, with the generator import and the three markers', () => {
    const source = declaration()

    expect(source).toMatch(
      /^import \{ definePipeline \} from '@turystack\/pipeline'\n/,
    )
    expect(source).toContain(
      "    {\n      kind: 'api',\n      name: 'api',\n    },\n    {\n      kind: 'docs',\n      name: 'blueprint',\n    },\n    // turystack:pipeline-apps",
    )
    expect(source).toContain(
      "    {\n      name: 'iam',\n    },\n    // turystack:pipeline-domains",
    )
    expect(source).toContain(
      "    {\n      name: 'theme',\n      unitTests: false,\n    },\n    {\n      name: 'web-ui',\n    },\n    // turystack:pipeline-packages",
    )
    expect(source).toContain("project: 'acme',")

    for (const marker of [
      PIPELINE_APPS_MARKER,
      PIPELINE_DOMAINS_MARKER,
      PIPELINE_PACKAGES_MARKER,
    ]) {
      expect(source.split(marker)).toHaveLength(2)
    }
  })

  it('takes the entries add domain and add audience write above the markers, once', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'pipeline-template-'))

    directories.push(directory)

    const file = join(directory, 'pipeline.ts')

    await writeFile(file, declaration())

    for (let run = 0; run < 2; run += 1) {
      await insertBefore(
        file,
        PIPELINE_DOMAINS_MARKER,
        pipelineDomainEntry('order'),
      )
      await insertBefore(
        file,
        PIPELINE_APPS_MARKER,
        pipelineAppEntry('partner', 'spa'),
      )
    }

    const source = await readFile(file, 'utf8')

    expect(source).toContain(
      "      name: 'iam',\n    },\n    {\n      name: 'order',\n    },\n    // turystack:pipeline-domains",
    )
    expect(source.split("name: 'order'")).toHaveLength(2)
    expect(source).toContain(
      "      name: 'blueprint',\n    },\n    {\n      kind: 'spa',\n      name: 'partner',\n    },\n    // turystack:pipeline-apps",
    )
    expect(source.split("name: 'partner'")).toHaveLength(2)
  })
})

describe('declarePipelineService', () => {
  it('declares no DynamoDB by default: turystack add dynamodb does', () => {
    expect(declaration()).not.toMatch(/dynamodb/iu)
  })

  it('adds the service in key order and keeps one the project already declared', () => {
    const edit = declarePipelineService(declaration(), 'dynamodb', '2.5.2')

    expect('source' in edit ? edit.source : edit.problem).toMatch(
      /^ {2}services: \{\n {4}dynamodb: '2\.5\.2',\n {4}floci: '2\.7\.0-compat',\n {4}postgres: '16-alpine',\n/mu,
    )

    const moved = declaration().replace(
      '  services: {\n',
      "  services: {\n    dynamodb: '3.0.0',\n",
    )

    expect(declarePipelineService(moved, 'dynamodb', '2.5.2')).toEqual({
      source: moved,
    })
  })

  it('refuses a block it would have to drop a comment from, and a declaration with none', () => {
    const commented = declaration().replace(
      '  services: {\n',
      '  services: {\n    // the emulator CI starts\n',
    )

    expect(
      declarePipelineService(commented, 'dynamodb', '2.5.2'),
    ).toHaveProperty('problem')
    expect(
      declarePipelineService(
        "export default definePipeline({ project: 'acme' })\n",
        'dynamodb',
        '2.5.2',
      ),
    ).toHaveProperty('problem')
  })
})
