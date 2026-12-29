import { boardFileResponse, readBoardFile } from '@/lib/board-file'

type Context = {
  params: Promise<{
    file: string[]
  }>
}

/** As capturas e os relatórios do board; a senha é a do `proxy.ts`. */
export async function GET(
  request: Request,
  { params }: Context,
): Promise<Response> {
  const { file } = await params
  const found = await readBoardFile(file)

  return found
    ? boardFileResponse(found, request.headers.get('range'))
    : new Response('Not found', {
        status: 404,
      })
}
