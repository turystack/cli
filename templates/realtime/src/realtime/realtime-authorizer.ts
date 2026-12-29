import 'reflect-metadata'

import { createRealtimeAuthorizerHandler } from '@turystack/nestjs-notifications/realtime'

import { realtimeAuthorizerModule } from '@/realtime/realtime-authorizer.module.js'

// Each person hears their own channel alone: a room of the product is declared here, in `rooms`.
export const handler = createRealtimeAuthorizerHandler({
  module: realtimeAuthorizerModule,
})
