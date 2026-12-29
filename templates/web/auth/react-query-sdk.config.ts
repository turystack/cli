import { defineConfig } from '@turystack/react-query-sdk'

export default defineConfig({
  input: '../api/openapi/auth.json',
  // A write here takes the person onward: read again, what it left behind would answer a refusal.
  invalidates: {
    Invitation: false,
    // turystack:if company
    Organization: false,
    // turystack:end
  },
})
