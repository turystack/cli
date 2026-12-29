// turystack:file-if workspaces
import type { z } from 'zod'

import { Entity, EntityOf, verdicts } from '@turystack/entity'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { workspaceSchema } from '@/entities/workspace/workspace.schema.js'

type Row = z.infer<typeof workspaceSchema>

@Entity('iam.workspace')
export class Workspace extends EntityOf(workspaceSchema) {
  belongsTo(organizationId: string): boolean {
    return this.organization_id === organizationId
  }

  rename(name: Row['name']): void {
    this.name = name
  }

  checkIfCanDelete(): void {
    if (this.is_default) {
      throw new iamExceptions.defaultWorkspace()
    }
  }

  get can() {
    return verdicts({
      delete: () => this.checkIfCanDelete(),
    })
  }

  describe() {
    return {
      can: this.can,
      is_default: this.is_default,
      name: this.name,
      slug: this.slug,
      workspace_id: this.workspace_id,
    }
  }
}
