// What answers an app's SDK in its specs. Only the network is replaced: the request goes through the real client, so a refusal arrives as it does in the app, and an accepted write makes stale what it changes.
type Options = {
  headers?: Record<string, string>
  signal?: AbortSignal
}

type Operation = {
  fetch: (params: never, options?: Options) => Promise<unknown>
}

type Send = (params: unknown, options?: Options) => Promise<unknown>

type Answer = (params: never) => unknown

type Refusal = {
  response?: {
    data: unknown
    headers: object
    status: number
  }
}

const CALL_HEADER = 'x-test-call'

const answers = new Map<Operation, Answer>()

const calls = new Map<string, Promise<Response>>()

async function responseOf(
  answer: () => unknown,
  isRead: boolean,
): Promise<Response> {
  try {
    const data = await answer()

    // A read the spec left unanswered: the API is down for it.
    if (data === undefined && isRead) {
      throw new TypeError('Failed to fetch')
    }

    return data === undefined
      ? new Response(null, {
          status: 204,
        })
      : Response.json(data)
  } catch (error) {
    const { response } = error as Refusal

    if (response === undefined) {
      throw error
    }

    return Response.json(response.data, {
      headers: Object.entries(response.headers).map(([name, value]) => [
        name,
        String(value),
      ]),
      status: response.status,
    })
  }
}

/**
 * Answers an operation of the SDK with the spec's mock, which receives the
 * params the screen sent and answers the body, or rejects with `apiFailure`.
 *
 * @example
 * const read = vi.fn()
 *
 * answerWith(listMembers, read)
 */
export function answerWith(operation: Operation, answer: Answer): void {
  const answered = answers.has(operation)

  answers.set(operation, answer)

  if (answered) {
    return
  }

  const send = operation.fetch as Send
  const isRead = 'query' in operation

  function ask(params: unknown = {}, options?: Options) {
    const call = String(calls.size)
    const response = responseOf(
      () => answers.get(operation)?.(params as never),
      isRead,
    )

    // Whoever asked reads the failure; here it only has to have an owner.
    response.catch(() => undefined)
    calls.set(call, response)

    return send(params, {
      ...options,
      headers: {
        ...options?.headers,
        [CALL_HEADER]: call,
      },
    })
  }

  operation.fetch = ask
}

/** The network of the specs: what `answerWith` prepared, and no answer to anything else. */
export const answeringFetch: typeof fetch = async (_address, init) => {
  const call = new Headers(init?.headers).get(CALL_HEADER)
  const response = call === null ? undefined : await calls.get(call)

  if (response === undefined) {
    throw new TypeError('Failed to fetch')
  }

  return response.clone()
}
