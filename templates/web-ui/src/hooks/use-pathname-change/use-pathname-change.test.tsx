import { renderHookWithProviders } from '@turystack/react-testing'
import { describe, expect, it, vi } from 'vitest'

import { usePathnameChange } from '@/hooks/use-pathname-change/use-pathname-change.js'

function mount() {
  const onChange = vi.fn()
  let pathname = '/'
  const { rerender } = renderHookWithProviders(() =>
    // A new function each time, as a layout hands it.
    usePathnameChange(pathname, () => onChange(pathname)),
  )

  return {
    onChange,
    show: (next: string) => {
      pathname = next
      rerender()
    },
  }
}

describe('usePathnameChange', () => {
  it('stays silent on the first page, and while it is the one on screen', () => {
    const { onChange, show } = mount()

    show('/')

    expect(onChange).not.toHaveBeenCalled()
  })

  it('tells each page once', () => {
    const { onChange, show } = mount()

    show('/members')
    show('/members')
    show('/')

    expect(onChange.mock.calls).toEqual([
      [
        '/members',
      ],
      [
        '/',
      ],
    ])
  })
})
