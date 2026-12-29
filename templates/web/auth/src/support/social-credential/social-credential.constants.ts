// turystack:file-if sign_in_social
/** Where a provider sends the browser back with its answer. */
export const SOCIAL_CALLBACK_PATH = '/social-callback'

// turystack:if sign_in_redirect
/** The session-storage key of a sign-in sent to a provider, by its state. */
export const SOCIAL_REQUEST_KEY_PREFIX = 'social-sign-in:'

// turystack:end
// turystack:if sign_in_google
export const GOOGLE_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth'

// turystack:end
// turystack:if sign_in_microsoft
export const MICROSOFT_AUTHORIZE_URL = 'https://login.microsoftonline.com'

// turystack:end
// turystack:if sign_in_facebook
export const FACEBOOK_AUTHORIZE_URL = 'https://www.facebook.com/v25.0/dialog/oauth'

// turystack:end
// turystack:if sign_in_apple
/** Sign in with Apple JS, the provider's own script for the web. */
export const APPLE_SCRIPT_URL =
  'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js'
// turystack:end
