import type {
  AppAccess,
  AppDetail,
  AppPeople,
  AppPlatform,
} from '../../create/questions/types.js'

export type AddAudienceOptions = {
  workingDirectory: string
  detail: AppDetail
  install: boolean
  localRoot?: string
  name: string
  /** The permission namespace the audience checks; by default, its people's. */
  permissions?: string
}

export type ParsedAddAudienceOptions = {
  access?: AppAccess
  help: boolean
  install: boolean
  localRoot?: string
  name?: string
  people?: AppPeople
  permissions?: string
  platform?: AppPlatform
  version: boolean
  yes: boolean
}
