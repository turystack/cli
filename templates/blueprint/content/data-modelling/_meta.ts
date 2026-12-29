import type { MetaRecord } from 'nextra'

const meta: MetaRecord = {
  '--tab': {
    title: 'Data Modelling',
    type: 'separator',
  },
  index: 'Overview',
  erd: 'ERD',
  iam: 'IAM',
  // turystack:if audit
  audit: 'Audit',
  // turystack:end
  // turystack:domains — `pnpm docs:new-domain` insere cada domain acima desta linha.
}

export default meta
