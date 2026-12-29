import type { Metadata } from 'next'

import { Board } from '@/components/board'

export const metadata: Metadata = {
  description: 'As tasks do projeto por status: objetivo, testes e evidência.',
  title: 'Board',
}

export default function BoardPage() {
  return (
    <main className="blueprint-screen">
      <Board />
    </main>
  )
}
