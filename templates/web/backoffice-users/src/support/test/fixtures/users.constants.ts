import type { PlatformUserListItem } from '@/~sdk/types/platform-user-list-item'

export const CUSTOMER_ROLE: PlatformUserListItem['roles'][number] = {
  audience: 'customer',
  key: 'customer',
  name: 'Customer',
  role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
}

export const OPERATOR_ROLE: PlatformUserListItem['roles'][number] = {
  audience: 'platform',
  key: 'operator',
  name: 'Operator',
  role_id: 'rol_00UTbRpot02sfVDyugrZeHey',
}
