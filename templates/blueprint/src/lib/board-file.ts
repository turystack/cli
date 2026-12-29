import { readFile, realpath } from 'node:fs/promises'
import { extname, join } from 'node:path'

import { BOARD_DIRECTORY } from './board'

/** O que a tela abre do board; as tasks ela já recebe resolvidas. */
const SERVED_FOLDERS = [
  'evidence',
  'reports',
]

const CONTENT_TYPES: Record<string, string> = {
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.json': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.webm': 'video/webm',
  '.webp': 'image/webp',
}

const RANGE = /^bytes=(\d*)-(\d*)$/

export type BoardFile = {
  bytes: Uint8Array<ArrayBuffer>
  contentType: string
}

/** Um arquivo de `evidence/` ou `reports/`; nada para qualquer outro caminho. */
export async function readBoardFile(
  segments: string[],
  directory: string = BOARD_DIRECTORY,
): Promise<BoardFile | undefined> {
  const [folder = '', ...rest] = segments
  const contentType = CONTENT_TYPES[extname(rest.at(-1) ?? '')]
  // O segmento chega decodificado: `%2F` e `%2e%2e` já são `/` e `..` aqui.
  const plain = rest.every(
    (segment) => !/[/\\\0]/.test(segment) && !/^\.{0,2}$/.test(segment),
  )
  if (!SERVED_FOLDERS.includes(folder) || !contentType || !plain) {
    return undefined
  }
  try {
    const root = await realpath(/*turbopackIgnore: true*/ directory)
    const file = join(/*turbopackIgnore: true*/ root, folder, ...rest)
    // Um link simbólico, no arquivo ou numa pasta do caminho, resolve para
    // outro lugar.
    const target = await realpath(/*turbopackIgnore: true*/ file)
    return target === file
      ? {
          bytes: new Uint8Array(await readFile(/*turbopackIgnore: true*/ file)),
          contentType,
        }
      : undefined
  } catch {
    return undefined
  }
}

/** A resposta com o arquivo, ou com o trecho pedido: o Safari só toca vídeo por trechos. */
export function boardFileResponse(
  { bytes, contentType }: BoardFile,
  range: string | null,
): Response {
  const headers = {
    'accept-ranges': 'bytes',
    'cache-control': 'private, no-store',
    'content-type': contentType,
    'x-content-type-options': 'nosniff',
  }
  const [, first = '', last = ''] = RANGE.exec(range ?? '') ?? []
  if (first === '' && last === '') {
    return new Response(bytes, {
      headers,
    })
  }

  const size = bytes.byteLength
  const start = first === '' ? Math.max(size - Number(last), 0) : Number(first)
  const end =
    first === '' || last === '' ? size - 1 : Math.min(Number(last), size - 1)
  if (start > end) {
    return new Response(null, {
      headers: {
        ...headers,
        'content-range': `bytes */${size}`,
      },
      status: 416,
    })
  }
  return new Response(bytes.subarray(start, end + 1), {
    headers: {
      ...headers,
      'content-range': `bytes ${start}-${end}/${size}`,
    },
    status: 206,
  })
}
