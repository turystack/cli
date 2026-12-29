// turystack:file-if company
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'

import { OrganizationChoiceList } from './organization-choice-list'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { chooseOrganization } from '@/~sdk/organization/choose-organization'
import { listOrganizations } from '@/~sdk/organization/list-organizations'
import messages from '@/i18n/__BASE_LOCALE__/index'

const read = vi.fn()
const choose = vi.fn()

answerWith(listOrganizations, read)

answerWith(chooseOrganization, choose)

const copy = messages.iam.organizationChoice

function choices(page = 1, totalPages = 1) {
  return {
    data: [
      {
        name: 'Ribeiro Turismo',
        organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
        role: {
          key: 'owner',
          name: 'Owner',
          role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
        },
        slug: 'ribeiro-turismo',
      },
      {
        name: 'Rota Sul',
        organization_id: 'org_00UTbSCJ702uW0G0DigW4WMC',
        role: {
          key: 'member',
          name: 'Member',
          role_id: 'rol_00UTbRpot02sfVDyugrZeHey',
        },
        slug: 'rota-sul',
      },
    ],
    meta: {
      limit: 50,
      mode: 'page' as const,
      page,
      total_items: 2,
      total_pages: totalPages,
    },
  }
}

function mount(transactionId = 'tx_1') {
  const onChosen = vi.fn()
  const onSignIn = vi.fn()
  const view = renderWithProviders(
    <OrganizationChoiceList
      clientId="__PRODUCT_APP__"
      onChosen={onChosen}
      onSignIn={onSignIn}
      transactionId={transactionId}
    />,
  )

  return {
    ...view,
    onChosen,
    onSignIn,
  }
}

function retry() {
  return screen.queryByRole('button', {
    name: messages.app.actions.tryAgain,
  })
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('the outcomes of the organizations read @five-outcomes', () => {
  it('pending: the title and no choice yet', () => {
    read.mockReturnValue(new Promise(() => undefined))

    mount()

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: copy.title,
      }),
    ).toBeDefined()
    expect(retry()).toBeNull()
  })

  it('empty: says so, with the way back to sign-in', async () => {
    read.mockResolvedValue({
      ...choices(),
      data: [],
    })

    mount()

    expect(await screen.findByText(copy.empty)).toBeDefined()
  })

  it('error: the refusal in its words, with a retry', async () => {
    read.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Service Unavailable'),
    )

    mount()

    expect(
      await screen.findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
    expect(retry()).not.toBeNull()
  })

  it('denied: an expired sign-in has no retry, only the way back @denial-visible', async () => {
    read.mockRejectedValue(apiFailure(401, 'oauth.invalid_grant', 'Expired'))

    const { onSignIn } = mount()

    expect(
      await screen.findByText(messages.oauth.errors.invalid_grant),
    ).toBeDefined()
    expect(retry()).toBeNull()

    await userEvent.setup().click(
      screen.getByRole('button', {
        name: copy.signInAgain,
      }),
    )

    expect(onSignIn).toHaveBeenCalled()
  })

  it('reads the organizations of this transaction', async () => {
    read.mockResolvedValue(choices())

    mount()

    await screen.findByText('Rota Sul')

    expect(read.mock.calls[0]?.[0]).toEqual({
      limit: 50,
      transaction_id: 'tx_1',
    })
  })

  it('loads the next organizations below the ones already read', async () => {
    const user = userEvent.setup()

    read.mockImplementation(({ page = 1 }: { page?: number }) => {
      const answer = choices(page, 2)

      return Promise.resolve({
        ...answer,
        data: answer.data.slice(page - 1, page),
      })
    })

    mount()

    await screen.findByText('Ribeiro Turismo')
    await user.click(
      await screen.findByRole('button', {
        name: copy.loadMore,
      }),
    )

    expect(await screen.findByText('Rota Sul')).toBeDefined()
    expect(screen.getByText('Ribeiro Turismo')).toBeDefined()
    expect(read.mock.calls.at(-1)?.[0]).toEqual({
      limit: 50,
      page: 2,
      transaction_id: 'tx_1',
    })
  })

  it('says it could not load more, and tries again', async () => {
    const user = userEvent.setup()

    read.mockImplementation(({ page = 1 }: { page?: number }) =>
      page === 1
        ? Promise.resolve(choices(1, 2))
        : Promise.reject(
            apiFailure(503, 'SERVICE_UNAVAILABLE', 'Service Unavailable'),
          ),
    )

    mount()

    await user.click(
      await screen.findByRole('button', {
        name: copy.loadMore,
      }),
    )

    expect(await screen.findByText(copy.moreFailed)).toBeDefined()
    expect(screen.getByText('Rota Sul')).toBeDefined()
    expect(retry()).not.toBeNull()
  })

  it('names the role held in each one in the reader’s language', async () => {
    read.mockResolvedValue(choices())

    mount()

    expect(
      // turystack:if localized_content
      await screen.findByText('Owner'),
      // turystack:else
      await screen.findByText(messages.iam.shippedRoles.owner.name),
      // turystack:end
    ).toBeDefined()
    expect(
      // turystack:if localized_content
      screen.getByText('Member'),
      // turystack:else
      screen.getByText(messages.iam.shippedRoles.member.name),
      // turystack:end
    ).toBeDefined()
  })

  it('success: chooses one, and hands the redirect up', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(choices())
    choose.mockResolvedValue({
      next_action: {
        type: 'redirect',
        url: 'http://__PRODUCT_APP__.__PROJECT__.localhost:1356/callback?code=abc',
      },
    })

    const { onChosen } = mount()

    await user.click(
      await screen.findByRole('button', {
        name: copy.openOf.replace('{name}', 'Rota Sul'),
      }),
    )

    await vi.waitFor(() => {
      expect(choose.mock.calls[0]?.[0].body).toEqual({
        organization_id: 'org_00UTbSCJ702uW0G0DigW4WMC',
        transaction_id: 'tx_1',
      })
    })
    expect(onChosen).toHaveBeenCalledWith(
      'http://__PRODUCT_APP__.__PROJECT__.localhost:1356/callback?code=abc',
    )
  })

  it('shows a refused choice in its words', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(choices())
    choose.mockRejectedValue(apiFailure(403, 'iam.out_of_scope', 'No'))

    mount()

    await user.click(
      await screen.findByRole('button', {
        name: copy.openOf.replace('{name}', 'Rota Sul'),
      }),
    )

    expect(
      await screen.findByText(messages.iam.errors.out_of_scope),
    ).toBeDefined()
  })

  it('says to open it from the application when there is no sign-in to complete', () => {
    mount('')

    expect(
      screen.getByText(messages.iam.signIn.missingTransaction),
    ).toBeDefined()
  })

  it('has no accessibility violations @axe-clean', async () => {
    read.mockResolvedValue(choices())

    const { container } = mount()

    await screen.findByText('Rota Sul')

    expect(await axe(container)).toHaveNoViolations()
  })
})
