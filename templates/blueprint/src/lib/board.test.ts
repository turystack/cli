import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { lastUpdate, readBoard, summarize, taskViews } from './board'
import { matches, partsOf, type Subtask } from './board-task'

const TASK = {
  cases: [
    {
      id: 'TC-1',
      level: 'unit',
      state: 'planned',
      text: 'recusa a lista cheia',
    },
  ],
  covers: [
    'CAT-1',
  ],
  deliveries: [],
  dependsOn: [],
  evidence: [],
  history: [
    {
      at: '2026-12-18',
      by: 'harness',
      status: 'open',
    },
  ],
  id: 'T-2',
  intent: 'As etiquetas nascem numeradas.',
  owner: 'Ana Exemplo',
  status: 'open',
  title: 'Criar várias etiquetas',
  touches: {
    apis: [
      'console',
    ],
    apps: [],
    consumers: [],
    domains: [
      'catalog',
    ],
    events: [],
    schedules: [
      'sweep-items',
    ],
  },
}

let directory: string

function write(name: string, content: unknown) {
  writeFileSync(
    join(directory, 'tasks', name),
    typeof content === 'string' ? content : JSON.stringify(content),
  )
}

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'board-'))
  mkdirSync(join(directory, 'tasks'))
})

afterEach(() => {
  rmSync(directory, {
    recursive: true,
  })
})

describe('readBoard', () => {
  it('the board of the project follows the contract', () => {
    expect(readBoard().problems).toEqual([])
  })

  it('the board is empty when the folder is missing', () => {
    const board = readBoard(join(directory, 'nada'))

    expect(board.tasks).toEqual([])
    expect(summarize(board).percent).toBe(0)
  })

  it('reads one task per file, in the order of their numbers', () => {
    write('T-10.json', {
      ...TASK,
      id: 'T-10',
    })
    write('T-2.json', TASK)

    expect(readBoard(directory).tasks.map(({ id }) => id)).toEqual([
      'T-2',
      'T-10',
    ])
  })

  it('a file in conflict does not bring the others down', () => {
    write('T-2.json', TASK)
    write('T-3.json', '<<<<<<< ours')

    const { problems, tasks } = readBoard(directory)

    expect(tasks).toHaveLength(1)
    expect(problems).toEqual([
      {
        file: 'T-3.json',
        message: 'not valid JSON',
      },
    ])
  })

  it.each([
    [
      {
        id: 'T-9',
      },
      'id must be T-2',
    ],
    [
      {
        owner: 'ana@exemplo.com',
      },
      'never an e-mail',
    ],
    [
      {
        status: 'aberta',
      },
      'status is open',
    ],
    [
      {
        touches: {
          apps: [],
        },
      },
      'touches needs',
    ],
    [
      {
        cases: [
          {
            id: 'TC-1',
            level: 'unit',
            state: 'approved',
            text: 'x',
          },
        ],
      },
      'state is planned',
    ],
    [
      {
        evidence: [
          {
            caption: 'x',
            file: 'evidence/T-2/a.gif',
            kind: 'gif',
          },
        ],
      },
      'poster is missing',
    ],
    [
      {
        evidence: [
          {
            caption: 'x',
            file: 'evidence/T-2/../T-3/a.png',
            kind: 'image',
          },
        ],
      },
      'evidence lives in evidence/T-2/',
    ],
    [
      {
        subtasks: [
          {
            part: 'design',
            status: 'open',
          },
        ],
      },
      'part is contract',
    ],
    [
      {
        subtasks: [
          {
            part: 'backend',
            status: 'blocked',
          },
        ],
      },
      'backend: status is open',
    ],
    [
      {
        subtasks: [
          {
            part: 'backend',
            places: 'apps/console',
            status: 'open',
          },
        ],
      },
      'backend: places is a list of folders',
    ],
    [
      {
        subtasks: [
          {
            id: 'T-2.1',
            part: 'backend',
            status: 'open',
          },
          {
            part: 'backend',
            status: 'open',
          },
        ],
      },
      'backend appears more than once and needs an id in each',
    ],
    [
      {
        mode: 'alone',
      },
      'mode is together',
    ],
  ])('refuses %j', (fields, message) => {
    write('T-2.json', {
      ...TASK,
      ...fields,
    })

    const { problems, tasks } = readBoard(directory)

    expect(tasks).toEqual([])
    expect(problems[0]?.message).toContain(message)
  })
})

describe('the parts of a delivery', () => {
  const DELIVERY = {
    ...TASK,
    impact: {
      operations: [
        'cancelar um pedido',
      ],
      screens: [
        'detalhe do pedido',
      ],
    },
    mode: 'together',
    status: 'doing',
    subtasks: [
      {
        doneAt: '2026-12-20T10:00:00.000Z',
        part: 'contract',
        startedAt: '2026-12-20T09:00:00.000Z',
        status: 'done',
      },
      {
        part: 'frontend-draft',
        startedAt: '2026-12-20T09:00:00.000Z',
        status: 'doing',
      },
      {
        part: 'backend',
        status: 'open',
      },
      {
        part: 'frontend',
        status: 'open',
      },
      {
        part: 'e2e',
        status: 'open',
      },
    ],
  }
  const waitsOf = (fields: object) => {
    write('T-2.json', {
      ...DELIVERY,
      ...fields,
    })
    const [task] = taskViews(readBoard(directory))
    return Object.fromEntries(
      (task?.parts ?? []).map(({ id, part, waitsFor }) => [
        id ?? part,
        waitsFor?.map((wait) =>
          typeof wait === 'string' ? wait : (wait.id ?? wait.part),
        ),
      ]),
    )
  }

  it('a task without parts shows none', () => {
    write('T-2.json', TASK)

    expect(taskViews(readBoard(directory))[0]?.parts).toEqual([])
  })

  it('each part says who answers for it and what it waits for', () => {
    write('T-2.json', DELIVERY)
    const [task] = taskViews(readBoard(directory))

    expect(task?.parts.map(({ lead }) => lead)).toEqual([
      'Framer',
      'Finisher',
      'Framer',
      'Finisher',
      'Commissioner',
    ])
    expect(waitsOf({})).toEqual({
      backend: [
        'approval',
        'validation',
      ],
      contract: undefined,
      e2e: [
        'backend',
        'frontend',
      ],
      frontend: [
        'frontend-draft',
      ],
      'frontend-draft': undefined,
    })
  })

  it('the backend can start once people have approved', () => {
    expect(
      waitsOf({
        approvedBy: 'Ana Exemplo',
        designValidatedBy: 'Ana Exemplo',
      }).backend,
    ).toEqual([])
    expect(
      waitsOf({
        approvedBy: 'Ana Exemplo',
        mode: 'talk',
      }).backend,
    ).toEqual([])
  })

  it('a part waits only for parts the delivery has', () => {
    expect(
      waitsOf({
        approvedBy: 'Ana Exemplo',
        mode: 'talk',
        subtasks: [
          {
            part: 'backend',
            status: 'open',
          },
        ],
      }),
    ).toEqual({
      backend: [],
    })
  })

  it('several pieces of one part show their id, title and place, and the proof waits for all of them', () => {
    const fields = {
      approvedBy: 'Ana Exemplo',
      mode: 'talk',
      subtasks: [
        {
          part: 'contract',
          status: 'done',
        },
        {
          part: 'backend',
          places: [
            'domains/sales',
          ],
          status: 'doing',
          title: 'Cancelar um pedido',
        },
        {
          part: 'backend',
          places: [
            'apps/workers',
          ],
          status: 'open',
          title: 'Avisar quem comprou',
        },
        {
          part: 'e2e',
          status: 'open',
        },
      ].map((subtask, index) => ({
        ...subtask,
        id: `T-2.${index + 1}`,
      })),
    }

    expect(waitsOf(fields)).toEqual({
      'T-2.1': undefined,
      'T-2.2': undefined,
      'T-2.3': [],
      'T-2.4': [
        'T-2.2',
        'T-2.3',
      ],
    })
    expect(taskViews(readBoard(directory))[0]?.parts[1]).toMatchObject({
      id: 'T-2.2',
      places: [
        'domains/sales',
      ],
      status: 'doing',
      title: 'Cancelar um pedido',
    })
  })

  it('the report of one piece among several carries its number, and that of an only piece the name of the part', () => {
    const subtasks: Subtask[] = [
      {
        id: 'T-2.1',
        part: 'contract',
        status: 'done',
      },
      {
        id: 'T-2.2',
        part: 'backend',
        status: 'done',
      },
      {
        id: 'T-2.3',
        part: 'backend',
        status: 'done',
      },
    ]
    write('T-2.json', {
      ...TASK,
      subtasks,
    })
    const [task] = readBoard(directory).tasks

    expect(
      task && partsOf(task, (file) => file).map(({ reportHref }) => reportHref),
    ).toEqual([
      'reports/T-2/contract.json',
      'reports/T-2/2.json',
      'reports/T-2/3.json',
    ])
  })

  it('a stopped task does not say what its parts wait for', () => {
    expect(
      waitsOf({
        status: 'superseded',
      }).e2e,
    ).toBeUndefined()
  })

  it('a report missing from the disk has no link', () => {
    write('T-9999.json', {
      ...DELIVERY,
      id: 'T-9999',
    })

    expect(
      taskViews(readBoard(directory))[0]?.parts[0]?.reportHref,
    ).toBeUndefined()
  })

  it('the date of a part counts as the last update of the board', () => {
    write('T-2.json', DELIVERY)

    expect(lastUpdate(readBoard(directory))).toBe('2026-12-20T10:00:00.000Z')
  })

  it.each([
    [
      'blueprint/content/domains/index.mdx#Aviso de vento',
      {
        href: '/domains#por-que-existe',
        name: 'Aviso de vento',
      },
    ],
    [
      'blueprint/content/domains/nada/index.mdx#Aviso de vento',
      {
        href: undefined,
        name: 'Aviso de vento',
      },
    ],
  ])('the discovery %s opens its page', (discovery, expected) => {
    write('T-2.json', {
      ...DELIVERY,
      discovery,
    })

    expect(taskViews(readBoard(directory))[0]?.discovery).toEqual(expected)
  })
})

describe('matches', () => {
  const ALL = {
    domain: '',
    milestone: '',
    owner: '',
    search: '',
    type: '',
  }

  it.each([
    [
      {
        search: 'varias ETIQUETAS',
      },
      true,
    ],
    [
      {
        search: 'etiquetas mapa',
      },
      false,
    ],
    [
      {
        type: 'api:console',
      },
      true,
    ],
    [
      {
        type: 'app:console',
      },
      false,
    ],
    [
      {
        type: 'schedules',
      },
      true,
    ],
    [
      {
        type: 'events',
      },
      false,
    ],
    [
      {
        domain: 'catalog',
        owner: 'Ana Exemplo',
      },
      true,
    ],
    [
      {
        owner: 'Bruno Exemplo',
      },
      false,
    ],
    [
      {
        milestone: 'Etiquetas',
      },
      true,
    ],
    [
      {
        milestone: 'Pedidos',
      },
      false,
    ],
  ])('%j → %s', (filters, expected) => {
    write('T-2.json', {
      ...TASK,
      milestone: 'Etiquetas',
    })
    const [task] = taskViews(readBoard(directory))

    expect(
      task &&
        matches(task, {
          ...ALL,
          ...filters,
        }),
    ).toBe(expected)
  })
})
