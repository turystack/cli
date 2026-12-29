// turystack:file-if notice_preference
/** The subjects a person switches, each with its words under `notification.categories`. */
export const NOTIFICATION_CATEGORIES = [
  'security',
] as const

/** The channels the product tells people through, in the order they are listed. */
export const NOTIFICATION_CHANNELS = [
// turystack:if notice_in_app
  'in_app',
// turystack:end
// turystack:if notice_email
  'email',
// turystack:end
// turystack:if notice_whatsapp
  'whatsapp',
// turystack:end
] as const
