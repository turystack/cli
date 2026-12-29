import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import { toast } from '@turystack/react-ui'
import { reportError } from '__SCOPE__/web-ui'

/**
 * What a sign-in form does with a failed submit. A refusal (4xx) is the
 * person's to read, on the form, in the words of its code; a failure nobody
 * expected (5xx, no answer) is reported and said in a toast, since
 * nothing on the form could fix it.
 */
export function useSubmitFailure(onRefused: (message: string) => void) {
  const errorText = useErrorText()

  return function fail(error: unknown) {
    const unexpected = isUnexpected(error)

    if (unexpected) {
      reportError(error)
      toast.error(errorText(error))

      return
    }

    onRefused(errorText(error))
  }
}
