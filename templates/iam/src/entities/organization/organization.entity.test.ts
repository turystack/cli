// turystack:file-if company
import { describe, expect, it, vi } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  MAX_ORGANIZATION_SLUG_ATTEMPTS,
  mockOrganization,
  ORGANIZATION_FOUNDING_ATTEMPTS,
  ORGANIZATION_SLUG_BASE_LENGTH,
  Organization,
} from '@/entities/organization/index.js'

describe('Organization', () => {
  describe('readers', () => {
    it('is active only while its status says so', () => {
      expect(mockOrganization().isActive()).toBe(true)
      expect(
        mockOrganization({
          status: 'suspended',
        }).isActive(),
      ).toBe(false)
    })

    it('is the platform only when its kind is platform', () => {
      expect(mockOrganization().isPlatform()).toBe(false)
      expect(
        mockOrganization({
          kind: 'platform',
        }).isPlatform(),
      ).toBe(true)
    })

// turystack:if workspaces
    it('allows many workspaces only in multi mode', () => {
      expect(mockOrganization().allowsManyWorkspaces()).toBe(false)
      expect(
        mockOrganization({
          workspace_mode: 'multi',
        }).allowsManyWorkspaces(),
      ).toBe(true)
    })
// turystack:end
  })

  describe('guards', () => {
    it('suspends an active customer once, and reinstates it once', () => {
      const organization = mockOrganization()

      expect(organization.can()).toEqual({
        reinstate: {
          allowed: false,
          reason: 'iam.organization_not_suspended',
        },
        suspend: {
          allowed: true,
          reason: null,
        },
      })
      expect(() => organization.reinstate()).toThrow(
        iamExceptions.organizationNotSuspended,
      )

      organization.suspend()

      expect(organization.status).toBe('suspended')
      expect(() => organization.suspend()).toThrow(
        iamExceptions.organizationAlreadySuspended,
      )

      organization.reinstate()

      expect(organization.status).toBe('active')
    })

    it('never suspends the platform, which every operator acts from', () => {
      const platform = mockOrganization({
        kind: 'platform',
      })

      expect(() => platform.suspend()).toThrow(
        iamExceptions.platformAlwaysActive,
      )
      expect(platform.can().suspend).toEqual({
        allowed: false,
        reason: 'iam.platform_always_active',
      })
      expect(platform.status).toBe('active')
    })

// turystack:if workspaces
    it('adds a workspace only to a multi-workspace organization', () => {
      expect(() =>
        mockOrganization({
          workspace_mode: 'multi',
        }).checkIfCanAddWorkspace(),
      ).not.toThrow()
      expect(() => mockOrganization().checkIfCanAddWorkspace()).toThrow(
        iamExceptions.singleWorkspaceOrganization,
      )
    })

    it('refuses single mode while the organization holds more than one workspace', () => {
      const organization = mockOrganization({
        workspace_mode: 'multi',
      })

      expect(() => organization.checkIfCanUseMode('single', 2)).toThrow(
        iamExceptions.singleWorkspaceOrganization,
      )
      expect(() => organization.checkIfCanUseMode('single', 1)).not.toThrow()
      expect(() => organization.checkIfCanUseMode('multi', 5)).not.toThrow()
    })
// turystack:else

// turystack:end
  })

  describe('checkIfServedBy', () => {
    it('lets in only a client acting for organizations of its own kind', () => {
      const customer = mockOrganization()
      const platform = mockOrganization({
        kind: 'platform',
      })

      expect(() => customer.checkIfServedBy('customer')).not.toThrow()
      expect(() => platform.checkIfServedBy('platform')).not.toThrow()
      expect(() => customer.checkIfServedBy('platform')).toThrow(
        iamExceptions.organizationOutsideClient,
      )
      expect(() => platform.checkIfServedBy('customer')).toThrow(
        iamExceptions.organizationOutsideClient,
      )
      expect(() => customer.checkIfServedBy(null)).toThrow(
        iamExceptions.organizationOutsideClient,
      )
    })
  })

// turystack:if company_invite_only
  it('invites a first owner only while nobody belongs to it', () => {
    expect(() => Organization.checkIfCanInviteFirstOwner(false)).not.toThrow()
    expect(() => Organization.checkIfCanInviteFirstOwner(true)).toThrow(
      iamExceptions.organizationHasOwner,
    )
  })

// turystack:end
// turystack:if open_sign_up
  describe('isFoundableThrough', () => {
    it('says whether the client serves customer organizations', () => {
      expect(Organization.isFoundableThrough('customer')).toBe(true)
      expect(Organization.isFoundableThrough('platform')).toBe(false)
      expect(Organization.isFoundableThrough(null)).toBe(false)
    })
  })

  describe('checkIfFoundableThrough', () => {
    it('founds an organization only through a client of customer organizations', () => {
      expect(() =>
        Organization.checkIfFoundableThrough('customer'),
      ).not.toThrow()
      expect(() => Organization.checkIfFoundableThrough('platform')).toThrow(
        iamExceptions.signUpClosed,
      )
      expect(() => Organization.checkIfFoundableThrough(null)).toThrow(
        iamExceptions.signUpClosed,
      )
    })
  })

// turystack:end
  describe('slugify', () => {
    it('lowers the name, drops accents and joins the words with dashes', () => {
      expect(Organization.slugify('  Ação & Viagens Ltda.  ')).toBe(
        'acao-viagens-ltda',
      )
    })

    it('falls back to a fixed slug when nothing of the name survives', () => {
      expect(Organization.slugify('!!!')).toBe('organization')
    })

    it('cuts a long name short, so a numbered or timestamped suffix still fits the slug', () => {
      const slug = Organization.slugify(
        'Corrida e2e+dev-e2e-202611281946-a1b2c3d4-person-abcdefgh@e2e.invalid',
      )

      expect(slug).toBe('corrida-e2e-dev-e2e-202611281946-a1b2c3d')
      expect(slug.length).toBeLessThanOrEqual(ORGANIZATION_SLUG_BASE_LENGTH)
    })
  })

  describe('slugCandidates', () => {
    it(`tries the bare slug first, then ${MAX_ORGANIZATION_SLUG_ATTEMPTS - 1} numbered ones`, () => {
      const candidates = Organization.slugCandidates('Acme Viagens')

      expect(candidates).toHaveLength(MAX_ORGANIZATION_SLUG_ATTEMPTS)
      expect(candidates.slice(0, 3)).toEqual([
        'acme-viagens',
        'acme-viagens-1',
        'acme-viagens-2',
      ])
      expect(candidates.at(-1)).toBe(
        `acme-viagens-${MAX_ORGANIZATION_SLUG_ATTEMPTS - 1}`,
      )
      expect(new Set(candidates).size).toBe(candidates.length)
    })
  })

  describe('retryWhileSlugTaken', () => {
    it('returns what the first founding gives', async () => {
      const found = vi.fn().mockResolvedValue('founded')

      await expect(Organization.retryWhileSlugTaken(found)).resolves.toBe(
        'founded',
      )
      expect(found).toHaveBeenCalledTimes(1)
    })

    it('founds again when the slug was just taken', async () => {
      const found = vi
        .fn()
        .mockRejectedValueOnce(new iamExceptions.slugTaken())
        .mockResolvedValue('founded')

      await expect(Organization.retryWhileSlugTaken(found)).resolves.toBe(
        'founded',
      )
      expect(found).toHaveBeenCalledTimes(2)
    })

    it(`keeps the slug refusal after ${ORGANIZATION_FOUNDING_ATTEMPTS} attempts`, async () => {
      const found = vi.fn().mockRejectedValue(new iamExceptions.slugTaken())

      await expect(Organization.retryWhileSlugTaken(found)).rejects.toThrow(
        iamExceptions.slugTaken,
      )
      expect(found).toHaveBeenCalledTimes(ORGANIZATION_FOUNDING_ATTEMPTS)
    })

    it('does not try again on any other failure', async () => {
      const failure = new Error('connection lost')
      const found = vi.fn().mockRejectedValue(failure)

      await expect(Organization.retryWhileSlugTaken(found)).rejects.toBe(
        failure,
      )
      expect(found).toHaveBeenCalledTimes(1)
    })
  })
})
