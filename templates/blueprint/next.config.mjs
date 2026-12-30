import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import nextra from 'nextra'

// Raiz do monorepo: é lá que o pnpm guarda os pacotes que o Next resolve.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const withNextra = nextra({
  contentDirBasePath: '/',
  search: {
    codeblocks: false,
  },
})

export default withNextra({
  agentRules: false,
  // Desligado para sempre: o badge do Next fica por cima do iframe do Design
  // e do conteúdo; o blueprint não é o app que se depura aqui.
  devIndicators: false,
  experimental: {
    // Os mapas do servidor passam do que a Amplify aceita: só no dev.
    turbopackSourceMaps: process.env.NODE_ENV !== 'production',
  },
  // `.board` mora fora do blueprint: sem isto o build publicado não leva as
  // capturas nem os relatórios que a rota lê.
  outputFileTracingIncludes: {
    '/board/*': [
      '../.board/evidence/**/*',
      '../.board/reports/**/*',
    ],
  },
  outputFileTracingRoot: root,
  reactStrictMode: true,
  turbopack: {
    root,
  },
})
