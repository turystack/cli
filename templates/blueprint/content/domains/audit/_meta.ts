// turystack:file-if audit
import type { MetaRecord } from 'nextra'

const meta: MetaRecord = {
  index: 'Overview',
  // turystack:entities — `pnpm docs:new-entity` insere cada entity (e o separador Entities) acima desta linha.
  // turystack:flows — `pnpm docs:new-flow` insere cada flow (e o separador Flows) acima desta linha.
  '--coverage': {
    title: 'Cobertura',
    type: 'separator',
  },
  'operation-coverage': 'Cobertura por operação',
}

export default meta
