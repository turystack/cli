export type AddDomainOptions = {
  workingDirectory: string
  install: boolean
  localRoot?: string
  name: string
  /**
   * The domain's first aggregate, kebab-case: `entities/<entity>/` holds its
   * five files. Asked, never derived from the domain's name.
   */
  entity: string
  /**
   * The id prefix of the entity's table, two to four lowercase letters:
   * `sub` → `schema.id('sub')`, ids `sub_…`. Asked, never derived.
   */
  idPrefix: string
  /** Id prefix of the domain's rules in the blueprint (`IAM` → `IAM-13`). */
  prefix?: string
  /**
   * The domain's 3-letter code in the root `package.json`
   * (`turystack.domainCodes`, `gate:domain-codes`). Defaults to the prefix
   * lowercased when it is three letters; required otherwise.
   */
  code?: string
}

export type ParsedAddDomainOptions = {
  help: boolean
  install: boolean
  localRoot?: string
  name?: string
  entity?: string
  idPrefix?: string
  prefix?: string
  code?: string
  version: boolean
  yes: boolean
}
