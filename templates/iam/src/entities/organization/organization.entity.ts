// turystack:file-if company
import type { z } from 'zod'

import { Entity, EntityOf, verdicts } from '@turystack/entity'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  MAX_ORGANIZATION_SLUG_ATTEMPTS,
  ORGANIZATION_FOUNDING_ATTEMPTS,
  ORGANIZATION_SLUG_BASE_LENGTH,
} from '@/entities/organization/organization.constants.js'
import { organizationSchema } from '@/entities/organization/organization.schema.js'
import type {
  OrganizationKind,
// turystack:if workspaces
  OrganizationWorkspaceMode,
// turystack:end
} from '@/entities/organization/organization.types.js'

type Row = z.infer<typeof organizationSchema>

@Entity('iam.organization')
export class Organization extends EntityOf(organizationSchema) {
  isActive(): boolean {
    return this.status === 'active'
  }

  isPlatform(): boolean {
    return this.kind === 'platform'
  }

// turystack:if workspaces
  allowsManyWorkspaces(): boolean {
    return this.workspace_mode === 'multi'
  }

  edit(changes: Partial<Pick<Row, 'name' | 'slug' | 'workspace_mode'>>): void {
    if (changes.name !== undefined) {
      this.name = changes.name
    }

    if (changes.slug !== undefined) {
      this.slug = changes.slug
    }

    if (changes.workspace_mode !== undefined) {
      this.workspace_mode = changes.workspace_mode
    }
  }
// turystack:else
  edit(changes: Partial<Pick<Row, 'name' | 'slug'>>): void {
    if (changes.name !== undefined) {
      this.name = changes.name
    }

    if (changes.slug !== undefined) {
      this.slug = changes.slug
    }
  }
// turystack:end

  suspend(): void {
    this.checkIfCanSuspend()
    this.status = 'suspended'
  }

  reinstate(): void {
    this.checkIfCanReinstate()
    this.status = 'active'
  }

  // The operators act from the platform: closing it would lock out who could open it again.
  checkIfCanSuspend(): void {
    const platform = this.isPlatform()

    if (platform) {
      throw new iamExceptions.platformAlwaysActive()
    }

    const active = this.isActive()

    if (!active) {
      throw new iamExceptions.organizationAlreadySuspended()
    }
  }

  checkIfCanReinstate(): void {
    const active = this.isActive()

    if (active) {
      throw new iamExceptions.organizationNotSuspended()
    }
  }

  can() {
    return verdicts({
      reinstate: () => this.checkIfCanReinstate(),
      suspend: () => this.checkIfCanSuspend(),
    })
  }

// turystack:if workspaces
  describe() {
    return {
      can: this.can(),
      created_at: this.created_at,
      kind: this.kind,
      name: this.name,
      organization_id: this.organization_id,
      slug: this.slug,
      status: this.status,
      workspace_mode: this.workspace_mode,
    }
  }

  checkIfCanAddWorkspace(): void {
    const allowsManyWorkspaces = this.allowsManyWorkspaces()

    if (!allowsManyWorkspaces) {
      throw new iamExceptions.singleWorkspaceOrganization()
    }
  }

  checkIfCanUseMode(mode: OrganizationWorkspaceMode, workspaces: number): void {
    if (mode === 'single' && workspaces > 1) {
      throw new iamExceptions.singleWorkspaceOrganization()
    }
  }
// turystack:else
  describe() {
    return {
      can: this.can(),
      created_at: this.created_at,
      kind: this.kind,
      name: this.name,
      organization_id: this.organization_id,
      slug: this.slug,
      status: this.status,
    }
  }
// turystack:end

  checkIfServedBy(kind: OrganizationKind | null): void {
    const served = this.kind === kind

    if (!served) {
      throw new iamExceptions.organizationOutsideClient()
    }
  }

// turystack:if open_sign_up
  static isFoundableThrough(kind: OrganizationKind | null): boolean {
    return kind === 'customer'
  }

  static checkIfFoundableThrough(kind: OrganizationKind | null): void {
    const foundable = Organization.isFoundableThrough(kind)

    if (!foundable) {
      throw new iamExceptions.signUpClosed()
    }
  }

// turystack:end
// turystack:if company_invite_only
  // Past its first member the organization invites its own people.
  static checkIfCanInviteFirstOwner(hasMembers: boolean): void {
    if (hasMembers) {
      throw new iamExceptions.organizationHasOwner()
    }
  }

// turystack:end
  static slugify(name: string): string {
    const slug = name
      .normalize('NFD')
      .replace(/[̀-ͯ]/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/gu, '-')
      .replace(/^-+|-+$/gu, '')
      .slice(0, ORGANIZATION_SLUG_BASE_LENGTH)
      .replace(/-+$/u, '')

    return slug === '' ? 'organization' : slug
  }

  static slugCandidates(name: string): string[] {
    const base = Organization.slugify(name)

    return Array.from(
      {
        length: MAX_ORGANIZATION_SLUG_ATTEMPTS,
      },
      (_, suffix) => (suffix === 0 ? base : `${base}-${suffix}`),
    )
  }

  // Past the last attempt the refusal stands: a 409, never the unique violation's 500.
  static async retryWhileSlugTaken<T>(found: () => Promise<T>): Promise<T> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await found()
      } catch (error) {
        const slugTaken = error instanceof iamExceptions.slugTaken
        const attemptsLeft = attempt < ORGANIZATION_FOUNDING_ATTEMPTS

        if (!(slugTaken && attemptsLeft)) {
          throw error
        }
      }
    }
  }
}
