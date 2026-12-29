/**
 * A theme's CSS, as the native theme file both platforms load
 * (`TuryThemeValues(json:)` on iOS, `TuryThemeValues.fromJson(…)` on Android).
 *
 * The converter is native-ui's own, from the installed package: its
 * `theme-from-css` entry (the `native-ui-theme` bin is the same script) and its
 * token contract. Nothing is copied here, so a token native-ui adds is read on
 * the next build.
 */

import { tokens } from '@turystack/native-ui/contract'

export {
  declarations,
  stripComments,
  themeFromCss,
  topLevelBlocks,
} from '@turystack/native-ui/theme-from-css'

/** native-ui's token contract: the colours in its order, which is the JSON's, and the radius scale. */
export const NATIVE_TOKENS = tokens
