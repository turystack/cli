import { afterEach, vi } from 'vitest'

// Every test file starts from the same process: a stubbed variable or a
// spied method never leaks into the next test.
afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})
