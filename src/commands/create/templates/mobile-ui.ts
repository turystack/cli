import type { GeneratedFiles } from '../../../workspace/fs.js'

/**
 * `packages/mobile-ui` — the native pair of `packages/web-ui` (roadmap item
 * 28), born as its folders only: the tree `frontend-pattern-skill` writes for
 * it (`STR-10`), each folder held by a `.gitkeep`. No manifest and no code: the
 * `Package.swift`, the Gradle module and the first pieces arrive with the
 * project's first native app, which is what they would build against.
 *
 * iOS in SwiftPM's layout under `ios/MobileUI/` (a package is named by its
 * folder, and native-ui's is already `ios`); Android in Gradle's under
 * `android/mobileui/`, in the package `com.<project>.mobileui`.
 */
export function generateMobileUiFiles(project: string): GeneratedFiles {
  const kotlinPackage = project.toLowerCase().replaceAll(/[^a-z0-9]/g, '')
  const ios = 'ios/MobileUI/Sources/MobileUI'
  const android = `android/mobileui/src/main/kotlin/com/${kotlinPackage}/mobileui`
  const folders = [
    `${ios}/Features`,
    `${ios}/Layouts`,
    `${ios}/Support`,
    `${android}/features`,
    `${android}/layouts`,
    `${android}/support`,
  ]

  return Object.fromEntries(
    folders.map((folder) => [
      `${folder}/.gitkeep`,
      '',
    ]),
  )
}
