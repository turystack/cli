import type { MetaRecord } from 'nextra'

/** Ordem e títulos das abas; `src/lib/docs-tabs.ts` lê daqui. */
const meta: MetaRecord = {
  overview: {
    title: 'Overview',
    type: 'page',
  },
  domains: {
    title: 'Domains',
    type: 'page',
  },
  'data-modelling': {
    title: 'Data Modelling',
    type: 'page',
  },
  'api-reference': {
    title: 'API Reference',
    type: 'page',
  },
  events: {
    title: 'Events',
    type: 'page',
  },
  schedulers: {
    title: 'Schedulers',
    type: 'page',
  },
  webhooks: {
    title: 'Webhooks',
    type: 'page',
  },
  // Rotas do app fora do Nextra: cada uma tem o próprio cabeçalho.
  index: {
    display: 'hidden',
  },
  board: {
    display: 'hidden',
  },
  brand: {
    display: 'hidden',
  },
  design: {
    display: 'hidden',
  },
  'sign-in': {
    display: 'hidden',
  },
}

export default meta
