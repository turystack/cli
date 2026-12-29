import { Global, Module } from '@nestjs/common'

import { iamProviders } from '__SCOPE__/iam'

@Global()
@Module({
  exports: iamProviders,
  providers: iamProviders,
})
export class IamDomainModule {}
