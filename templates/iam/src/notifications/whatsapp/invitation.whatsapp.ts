// turystack:file-if invite_whatsapp
import { defineWhatsApp } from '@turystack/nestjs-notifications/whatsapp'

// A template of Meta's with a button that opens the auth app: its address in WhatsApp Manager ends in the variable the token fills. Its name and languages are each stage's.
// turystack:if company
export const invitationWhatsApp = defineWhatsApp<{
  link: string
  organization_name: string
  token: string
}>({
  components: (properties) => [
    {
      parameters: [
        {
          text: properties.organization_name,
          type: 'text',
        },
      ],
      type: 'body',
    },
    {
      index: '0',
      parameters: [
        {
          text: properties.token,
          type: 'text',
        },
      ],
      sub_type: 'url',
      type: 'button',
    },
  ],
// turystack:else
export const invitationWhatsApp = defineWhatsApp<{
  link: string
  token: string
}>({
  components: (properties) => [
    {
      index: '0',
      parameters: [
        {
          text: properties.token,
          type: 'text',
        },
      ],
      sub_type: 'url',
      type: 'button',
    },
  ],
// turystack:end
  env: {
    languages: 'WHATSAPP_INVITATION_TEMPLATE_LANGUAGES',
    name: 'WHATSAPP_INVITATION_TEMPLATE_NAME',
  },
  id: 'iam.invitation',
})
