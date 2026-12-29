import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import {
  ALWAYS_GRANTED_KEYS,
  PERMISSION_KEYS,
  PERMISSIONS,
} from '@/entities/permission/index.js'
import type {
  ListPermissionsInput,
  ListPermissionsOptions,
} from '@/use-cases/permission/list-permissions/list-permissions.types.js'

const COLUMN = {
  description: 'description',
  key: 'key',
} as const

@Injectable()
export class ListPermissionsUseCase {
  constructor(
    @InjectRepository('iam_permission')
    private readonly permissionRepository: Repository<'iam_permission'>,
  ) {}

  async execute(
    { audiences, query }: ListPermissionsInput,
    options: ListPermissionsOptions,
  ) {
    const page = await this.permissionRepository.findPage({
      pagination: query.pagination,
      reader: options.reader,
      search: query.search && {
        ...query.search,
        fields: query.search.fields.map((field) => COLUMN[field]),
      },
      sort: query.sort.map((term) => ({
        ...term,
        field: COLUMN[term.field],
      })),
      where: (fields, { and, inArray }) =>
        and(
          inArray(fields.audience, [
            ...audiences,
          ]),
          inArray(fields.key, [
            ...PERMISSION_KEYS,
          ]),
        ),
    })

    // The where keeps only keys of the catalogue, so each row has its entry.
    return {
      ...page,
      data: page.data.flatMap((permission) => {
        const entry = PERMISSIONS.find(
          (candidate) => candidate.key === permission.key,
        )

        return entry
          ? [
              {
                audience: permission.audience,
                description: permission.description,
                group: entry.group,
                is_always_granted: ALWAYS_GRANTED_KEYS.has(entry.key),
                key: entry.key,
                title: entry.title,
              },
            ]
          : []
      }),
    }
  }
}
