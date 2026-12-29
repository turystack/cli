import { generateStaticParamsFor, importPage } from 'nextra/pages'

import { DocsBreadcrumb } from '@/components/docs-breadcrumb'
import { Hero } from '@/components/hero'
import { isReferencePage } from '@/lib/reference-pages'
import { useMDXComponents as getMDXComponents } from '@/mdx-components'

type PageProps = {
  params: Promise<{
    mdxPath?: string[]
  }>
}

type PageMetadata = {
  description?: string
  header?: boolean
  hero?: boolean
  title?: string
}

const everyPage = generateStaticParamsFor('mdxPath')

export async function generateStaticParams() {
  const pages = await everyPage()
  return pages.filter(
    ({ mdxPath }) =>
      !isReferencePage(
        [
          mdxPath,
        ]
          .flat()
          .join('/'),
      ),
  )
}

export async function generateMetadata(properties: PageProps) {
  const params = await properties.params
  const { metadata } = await importPage(params.mdxPath)
  return metadata
}

const Wrapper = getMDXComponents().wrapper

function PageHeader({ metadata }: { metadata: PageMetadata }) {
  if (metadata.hero) {
    return <Hero description={metadata.description} />
  }
  if (metadata.header === false) {
    return (
      <p
        aria-hidden
        className="docs-search-only"
      >
        {metadata.title}
        {metadata.description ? ` — ${metadata.description}` : ''}
      </p>
    )
  }
  return (
    <header className="docs-page-header">
      <h1>{metadata.title}</h1>
      {metadata.description ? <p>{metadata.description}</p> : null}
    </header>
  )
}

export default async function Page(properties: PageProps) {
  const params = await properties.params
  const {
    default: MDXContent,
    toc,
    metadata,
  } = await importPage(params.mdxPath)
  return (
    <Wrapper
      metadata={metadata}
      sourceCode=""
      toc={toc}
    >
      <DocsBreadcrumb />
      <PageHeader metadata={metadata as PageMetadata} />
      <MDXContent
        {...properties}
        params={params}
      />
    </Wrapper>
  )
}
