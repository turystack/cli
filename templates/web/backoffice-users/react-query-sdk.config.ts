import { defineConfig } from '@turystack/react-query-sdk'

export default defineConfig({
  input: '../api/openapi/backoffice.json',
  // What a write makes stale besides the reads of its own tag.
  invalidates: {
// turystack:if sign_in_password
    // A new password signs every other session out, and an account without one has one now.
    changePassword: [
      'getProfile',
      'Session',
    ],
// turystack:end
    // The session ends with the account: nothing is left to read.
    deleteAccount: false,
// turystack:if sign_in_social
    // The write answers the new profile, and the screen keeps it.
    deleteUserSocialIdentity: false,
// turystack:end
// turystack:if notice_preference
    // The write answers every switch, and the screen keeps them.
    NotificationPreference: false,
// turystack:end
    // The write answers the new profile, and the screen keeps it.
    Profile: false,
    // A role shows beside each person, and says what the session may do.
    Role: [
      'getProfile',
      'Invitation',
      'User',
      'UserRole',
    ],
    // The session is over: nothing is left to read.
    signOut: false,
    // A file on its way changes nothing: the write that takes it does.
    signUploadUrl: false,
    // A role somebody holds cannot be deleted, and the people list names each one's roles.
    UserRole: [
      'Role',
      'User',
    ],
  },
})
