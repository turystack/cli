import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server'
import { describe, expect, it } from 'vitest'

import { config } from './proxy'

function asksForTheCode(url: string): boolean {
  return unstable_doesMiddlewareMatch({
    config,
    nextConfig: {},
    url,
  })
}

describe('proxy', () => {
  it.each([
    '/',
    '/openapi/console.json',
    '/_pagefind/pagefind.js',
    '/_next/static/..%2f..%2fopenapi/console.json',
    '/_next/static/..%2F..%2Fapi-reference.json',
    '/_next/static/..%5c..%5casyncapi/events.json',
    '/_next/image/..%2f..%2fopenapi/console.json',
    '/api/auth/sign-in/..%2f..%2f..%2fopenapi/console.json',
  ])('guards %s', (url) => {
    expect(asksForTheCode(url)).toBe(true)
  })

  it.each([
    '/api/auth/sign-in',
    '/_next/static/chunks/%5Broot-of-the-server%5D__0a1b2c.js',
    '/_next/static/media/mark.0a1b2c.svg',
  ])('leaves %s to whoever is signing in', (url) => {
    expect(asksForTheCode(url)).toBe(false)
  })
})
