// One ES module with no node_modules beside it: `deploy-realtime` zips this file alone.
import path from 'node:path'

import { build } from 'esbuild'

const appDirectory = import.meta.dirname

// What the CommonJS dependencies read, which an ES module does not have.
const BANNER =
  "import { createRequire as topLevelCreateRequire } from 'module';const require = topLevelCreateRequire(import.meta.url);import { fileURLToPath as topLevelFileUrlToPath } from 'url';import { dirname as topLevelDirname } from 'path';const __filename = topLevelFileUrlToPath(import.meta.url);const __dirname = topLevelDirname(__filename);"

// Optional peers, loaded only when used: the authorizer uses none.
const EXTERNALS = [
  '@nestjs/microservices',
  '@nestjs/platform-express',
  '@nestjs/websockets',
  '@smithy/hash-node',
  '@turystack/nestjs-observability',
  'bufferutil',
  'class-transformer',
  'class-validator',
  'ioredis',
  'nodemailer',
  'pg-native',
  'utf-8-validate',
]

// pnpm installs one copy per set of peers, and two copies of a library break Nest's injection.
const singleCopyOfLibraries = {
  name: 'turystack-single-copy',
  setup(builder) {
    builder.onResolve(
      {
        filter: /^@turystack\//,
      },
      async (args) => {
        if (args.pluginData?.singleCopy) {
          return undefined
        }

        const fromApp = await builder.resolve(args.path, {
          kind: args.kind,
          pluginData: {
            singleCopy: true,
          },
          resolveDir: appDirectory,
        })

        if (fromApp.errors.length > 0) {
          return undefined
        }

        return {
          external: fromApp.external,
          path: fromApp.path,
        }
      },
    )
  },
}

await build({
  absWorkingDir: appDirectory,
  banner: {
    js: BANNER,
  },
  bundle: true,
  entryPoints: [
    path.join(appDirectory, 'src/realtime/realtime-authorizer.ts'),
  ],
  external: EXTERNALS,
  format: 'esm',
  // The logs name the classes, which the minifier would rename.
  keepNames: true,
  logLevel: 'error',
  mainFields: [
    'module',
    'main',
  ],
  minify: true,
  outfile: path.join(appDirectory, 'dist/realtime-authorizer.mjs'),
  platform: 'node',
  plugins: [
    singleCopyOfLibraries,
  ],
  sourcemap: false,
  target: 'node22',
  tsconfig: path.join(appDirectory, 'tsconfig.json'),
})
