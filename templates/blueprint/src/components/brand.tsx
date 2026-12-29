import Image from 'next/image'

import { BRAND_MARK } from '@/lib/brand'
import { PROJECT_NAME } from '@/lib/project'

type BrandProps = {
  size?: 'md' | 'lg'
}

const LOGO_SIZE = {
  lg: 44,
  md: 24,
} as const

/** O símbolo, o nome do projeto e "Blueprint". O símbolo é decorativo: o nome já diz quem é. */
export function Brand({ size = 'md' }: BrandProps) {
  return (
    <span
      className="blueprint-brand"
      data-size={size}
    >
      <Image
        alt=""
        className="blueprint-brand__logo"
        height={LOGO_SIZE[size]}
        priority
        src={BRAND_MARK}
        unoptimized
        width={LOGO_SIZE[size]}
      />
      <span className="blueprint-brand__name">{PROJECT_NAME}</span>
      <span className="blueprint-brand__suffix">Blueprint</span>
    </span>
  )
}
