export type AddSearchIndexOptions = {
  workingDirectory: string
  /** The domain that owns the data: `domains/<domain>`. */
  domain: string
  /**
   * The id prefix of the table's key (`schema.id('<prefix>')`). Read from
   * the project's schema when the table is there — a value given must then
   * agree; required when it is not, for the stub's key.
   */
  idPrefix?: string
  install: boolean
  localRoot?: string
  /** The index name, which is also the table it searches (`order_item`). */
  name: string
}

export type ParsedAddSearchIndexOptions = {
  domain?: string
  help: boolean
  idPrefix?: string
  install: boolean
  localRoot?: string
  name?: string
  version: boolean
  yes: boolean
}
