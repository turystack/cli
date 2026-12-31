import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { boardFileResponse, readBoardFile } from './board-file'

let directory: string

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'board-file-'))
  for (const folder of [
    'evidence/T-1',
    'reports/T-1',
    'tasks',
  ]) {
    mkdirSync(join(directory, folder), {
      recursive: true,
    })
  }
  writeFileSync(join(directory, 'evidence/T-1/a.webp'), 'imagem')
  writeFileSync(join(directory, 'evidence/T-1/notes.md'), 'nota')
  writeFileSync(join(directory, 'reports/T-1/report.html'), '<p>ok</p>')
  writeFileSync(join(directory, 'tasks/T-1.json'), '{}')
  symlinkSync(
    join(directory, 'tasks/T-1.json'),
    join(directory, 'reports/T-1/link.json'),
  )
  symlinkSync(join(directory, 'tasks'), join(directory, 'reports/linked'))
})

afterEach(() => {
  rmSync(directory, {
    recursive: true,
  })
})

describe('readBoardFile', () => {
  it.each([
    [
      'evidence/T-1/a.webp',
      'image/webp',
    ],
    [
      'reports/T-1/report.html',
      'text/html; charset=utf-8',
    ],
  ])('serves %s', async (path, contentType) => {
    const file = await readBoardFile(path.split('/'), directory)

    expect(file?.contentType).toBe(contentType)
  })

  it.each([
    [
      'tasks',
      'T-1.json',
    ],
    [
      'board.json',
    ],
    [
      'evidence',
      '..',
      'tasks',
      'T-1.json',
    ],
    [
      'evidence',
      '../tasks/T-1.json',
    ],
    [
      'evidence',
      '..\\tasks\\T-1.json',
    ],
    [
      'evidence',
      '',
      'etc',
      'x.json',
    ],
    [
      '',
      'evidence',
      'T-1',
      'a.webp',
    ],
    [
      'reports',
      'T-1',
      'link.json',
    ],
    [
      'reports',
      'linked',
      'T-1.json',
    ],
    [
      'evidence',
      'T-1',
      'notes.md',
    ],
    [
      'evidence',
      'T-1',
      'missing.png',
    ],
    [
      'evidence',
      'T-1',
    ],
  ])('refuses %s/%s', async (...segments) => {
    expect(await readBoardFile(segments, directory)).toBeUndefined()
  })
})

describe('boardFileResponse', () => {
  const FILE = {
    bytes: new TextEncoder().encode('0123456789'),
    contentType: 'video/mp4',
  }

  it('answers the whole file when there is no range', async () => {
    const response = boardFileResponse(FILE, null)

    expect(response.status).toBe(200)
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(await response.text()).toBe('0123456789')
  })

  it.each([
    [
      'bytes=2-4',
      '234',
      'bytes 2-4/10',
    ],
    [
      'bytes=7-',
      '789',
      'bytes 7-9/10',
    ],
    [
      'bytes=-2',
      '89',
      'bytes 8-9/10',
    ],
    [
      'bytes=8-99',
      '89',
      'bytes 8-9/10',
    ],
  ])('%s → %s', async (range, body, contentRange) => {
    const response = boardFileResponse(FILE, range)

    expect(response.status).toBe(206)
    expect(response.headers.get('content-range')).toBe(contentRange)
    expect(await response.text()).toBe(body)
  })

  it('a range past the end answers 416', () => {
    expect(boardFileResponse(FILE, 'bytes=10-').status).toBe(416)
  })
})
