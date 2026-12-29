import type { RedisConsumer } from './redis-template.js'

export type AddRedisOptions = {
  workingDirectory: string
  install: boolean
  /** The libraries to register in apps/api; empty: compose and env only. */
  consumers: RedisConsumer[]
  localRoot?: string
}

export type ParsedAddRedisOptions = Omit<AddRedisOptions, 'workingDirectory'>
