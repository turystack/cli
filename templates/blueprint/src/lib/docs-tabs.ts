import {
  AppWindow,
  Boxes,
  Clock,
  Code,
  Database,
  FileText,
  type LucideIcon,
  Package,
  Palette,
  SquareKanban,
  Webhook,
  Zap,
} from 'lucide-react'

import meta from '../../content/_meta'

export type DocsTab = {
  description: string
  href: string
  Icon: LucideIcon
  key: string
  title: string
}

const DETAILS: Record<
  string,
  {
    description: string
    Icon: LucideIcon
  }
> = {
  'api-reference': {
    description: 'As rotas de cada audience.',
    Icon: Code,
  },
  'data-modelling': {
    description: 'As tabelas de cada domain.',
    Icon: Database,
  },
  domains: {
    description: 'O que cada domain decide.',
    Icon: Boxes,
  },
  events: {
    description: 'O que cada domain publica.',
    Icon: Zap,
  },
  overview: {
    description: 'O produto em uma página.',
    Icon: Package,
  },
  schedulers: {
    description: 'O que roda sozinho.',
    Icon: Clock,
  },
  webhooks: {
    description: 'O que providers externos enviam.',
    Icon: Webhook,
  },
}

type MetaEntry = {
  display?: string
  title?: unknown
  type?: string
}

export const DOCS_TABS: DocsTab[] = Object.entries(
  meta as Record<string, MetaEntry>,
)
  .filter(([, entry]) => entry.type === 'page' && entry.display !== 'hidden')
  .map(([key, entry]) => ({
    description: DETAILS[key]?.description ?? '',
    href: `/${key}`,
    Icon: DETAILS[key]?.Icon ?? FileText,
    key,
    title: typeof entry.title === 'string' ? entry.title : key,
  }))

export const BOARD_LINK: DocsTab = {
  description: 'O andamento das tasks.',
  href: '/board',
  Icon: SquareKanban,
  key: 'board',
  title: 'Board',
}

export const BRAND_LINK: DocsTab = {
  description: 'A identidade da marca.',
  href: '/brand',
  Icon: Palette,
  key: 'brand',
  title: 'Brand',
}

export const DESIGN_LINK: DocsTab = {
  description: 'Os apps rodando em mock.',
  href: '/design',
  Icon: AppWindow,
  key: 'design',
  title: 'Design',
}
