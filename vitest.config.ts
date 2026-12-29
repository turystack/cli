import { defineConfig } from 'vitest/config'

// `templates/` is source of the generated projects: its tests need their
// dependencies and run there, never here.
export default defineConfig({
  test: {
    include: [
      'src/**/*.test.ts',
    ],
  },
})
