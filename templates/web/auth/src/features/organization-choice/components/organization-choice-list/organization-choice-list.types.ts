// turystack:file-if company
import type { ListOrganizationsData } from '@/~sdk/organization/list-organizations'

export type OrganizationChoice = ListOrganizationsData['data'][number]

export type OrganizationChoiceListProps = {
  clientId: string
  onChosen: (url: string) => void
  onSignIn: () => void
  transactionId: string
}

export type OrganizationChoiceRowProps = {
  busy: boolean
  choosing: boolean
  onChoose: (organization: OrganizationChoice) => void
  organization: OrganizationChoice
  reason?: string
}
