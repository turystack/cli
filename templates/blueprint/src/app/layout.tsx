import type { Metadata } from 'next'
import { ThemeProvider } from 'next-themes'
import { Head } from 'nextra/components'
import type { ReactNode } from 'react'
import '@fontsource-variable/geist'
import 'nextra-theme-docs/style.css'
import './global.css'
import './blueprint.css'
import './direction.css'

import { BRAND_MARK } from '@/lib/brand'
import { PROJECT_NAME } from '@/lib/project'

export const metadata: Metadata = {
  description: `Documentação interna de ${PROJECT_NAME}.`,
  icons: {
    icon: BRAND_MARK.src,
  },
  title: {
    default: `${PROJECT_NAME} Blueprint`,
    template: `%s · ${PROJECT_NAME} Blueprint`,
  },
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      dir="ltr"
      lang="pt-BR"
      suppressHydrationWarning
    >
      <Head
        backgroundColor={{
          dark: '#0a0a0a',
          light: '#ffffff',
        }}
      />
      <body>
        {/* Um provider só, para todas as páginas: o Layout do Nextra o encontra e não monta o seu, então ir do site para os docs nunca renderiza o script do tema no cliente. */}
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          disableTransitionOnChange
          storageKey="theme"
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
