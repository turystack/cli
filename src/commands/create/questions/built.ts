import { appliesTo, questionOf, viewOf } from './answers.js'
import { emailUse, provesRequiredContact, signsInCustomers } from './catalog.js'
import type { Answers, AnswersView, QuestionId } from './types.js'

function same(left: readonly string[], right: readonly string[]): boolean {
  return (
    left.length === right.length && left.every((value) => right.includes(value))
  )
}

function hasCompany(view: AnswersView): boolean {
  return view.get('tenancy') !== 'users'
}

/** Whether a person may prove the contact the team typed: a provider only proves an address. */
function claimsAccount(view: AnswersView): boolean {
  return (
    emailUse(view) === 'required' ||
    view
      .get('sign_in')
      .some((way) => way === 'password' || way.endsWith('code'))
  )
}

/**
 * The questions the generator does not follow in full yet, each with the
 * answers it does. `create` names the others in its summary instead of
 * writing something else in silence; a question leaves this list when its
 * templates read the answer.
 */
const PARTLY_BUILT: Partial<
  Record<QuestionId, (view: AnswersView) => boolean>
> = {
  // The project's own are always written; without a company, the API serves the customer too.
  apps: (view) =>
    hasCompany(view)
      ? same(
          view.get('apps').filter((app) => app !== 'customer'),
          [
            'backoffice',
            'console',
          ],
        )
      : same(view.get('apps'), [
          'backoffice',
          'customer',
        ]),
  // Push reaches native apps only, and a native app is its folder: the answer is recorded.
  channels: (view) => !view.get('channels').includes('push'),
  // With a company, an app written for the end user is still one they sign up to alone.
  customer_entry: (view) =>
    view.get('customer_entry') === 'self' ||
    (hasCompany(view) ? !signsInCustomers(view) : claimsAccount(view)),
  // A contact every account must have is proved even where no code was asked for.
  email_code: (view) =>
    view.get('email_code') !== 'none' || provesRequiredContact(view),
  phone_code: (view) =>
    view.get('phone_code') !== 'none' || provesRequiredContact(view),
}

export function notBuiltYet(given: Partial<Answers>): QuestionId[] {
  const view = viewOf(given)

  return (Object.keys(PARTLY_BUILT) as QuestionId[]).filter(
    (id) =>
      appliesTo(questionOf(id), view) && PARTLY_BUILT[id]?.(view) === false,
  )
}
