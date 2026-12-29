import type { ReactNode } from 'react'

export type ApplicationSettingRowProps = {
  action?: ReactNode // the one control that changes the setting
  description?: ReactNode // what it holds now, under the name
  icon: ReactNode // the setting's mark, a react-icons icon at 16
  label: string // the setting's name
  status?: ReactNode // a Badge beside the name, when the state is news
}
