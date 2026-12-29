import { defineConfig } from '@turystack/react-query-sdk'

export default defineConfig({
  input: '../api/openapi/console.json',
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
    // The session moves to another organization: every read answers anew.
    deleteOrganization: '*',
// turystack:if sign_in_social
    // The write answers the new profile, and the screen keeps it.
    deleteUserSocialIdentity: false,
// turystack:end
    // A role somebody holds cannot be deleted.
    Membership: [
      'Role',
    ],
    // The profile names the organization the session acts for.
    Organization: [
      'getProfile',
    ],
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
      'Membership',
    ],
    // The session is over: nothing is left to read.
    signOut: false,
    // A file on its way changes nothing: the write that takes it does.
    signUploadUrl: false,
    switchSession: '*',
    // turystack:if workspaces
    switchWorkspace: '*',
    // The profile lists the workspaces the session may act in.
    Workspace: [
      'getProfile',
    ],
    // turystack:end
  },
})
