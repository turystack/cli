import type { PermissionId, UnavailableProps } from '@turystack/react-ui'
import type { ReactNode } from 'react'

export type ApplicationProtectedSectionProps = {
  children: ReactNode // the section, with every read it makes
  headingLevel?: UnavailableProps['headingLevel'] // the reason card's title; default 2
  permissionIds: PermissionId[] // what reading the section asks for
}
