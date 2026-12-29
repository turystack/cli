import type { MDXComponents } from 'mdx/types'
import { useMDXComponents as getThemeComponents } from 'nextra-theme-docs'
import type { ComponentProps } from 'react'

import { ApiReference } from '@/components/mdx/api-reference'
import { Callout } from '@/components/mdx/callout'
import { Card, Cards } from '@/components/mdx/cards'
import { Mermaid } from '@/components/mdx/mermaid'
import { Step, Steps } from '@/components/mdx/steps'

const themeComponents = getThemeComponents()
const ThemeTable = themeComponents.table ?? 'table'

export function useMDXComponents(components?: MDXComponents) {
  return {
    ...themeComponents,
    ApiReference,
    Callout,
    Card,
    Cards,
    Mermaid,
    Step,
    Steps,
    table: (props: ComponentProps<'table'>) => (
      <div className="docs-table">
        <ThemeTable {...props} />
      </div>
    ),
    ...components,
  }
}
