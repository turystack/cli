import { describe, expect, it } from 'vitest'

import { generateMobileUiFiles } from './mobile-ui.js'

describe('generateMobileUiFiles', () => {
  it('emits only the folder tree of the skill, each held by an empty .gitkeep', () => {
    const files = generateMobileUiFiles('acme')

    expect(Object.keys(files).sort()).toEqual([
      'android/mobileui/src/main/kotlin/com/acme/mobileui/features/.gitkeep',
      'android/mobileui/src/main/kotlin/com/acme/mobileui/layouts/.gitkeep',
      'android/mobileui/src/main/kotlin/com/acme/mobileui/support/.gitkeep',
      'ios/MobileUI/Sources/MobileUI/Features/.gitkeep',
      'ios/MobileUI/Sources/MobileUI/Layouts/.gitkeep',
      'ios/MobileUI/Sources/MobileUI/Support/.gitkeep',
    ])
    expect(Object.values(files).every((content) => content === '')).toBe(true)
  })

  it('names the Kotlin package after the project, without what a package cannot hold', () => {
    const files = generateMobileUiFiles('acme-store')

    expect(Object.keys(files)).toContain(
      'android/mobileui/src/main/kotlin/com/acmestore/mobileui/support/.gitkeep',
    )
  })
})
