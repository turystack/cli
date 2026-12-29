import type { Features } from '../questions/features.js'
import type { CopyTree } from './i18n.js'
import { wordsWith } from './web-copy-conditions.js'

// turystack-proof:pattern-data — this file emits translations as source text.

/** The words of the person's notices: the `notification` namespace of the apps that show them. */
export const NOTIFICATION_COPY: CopyTree = {
  categories: {
    security: {
      description: {
        de: 'Neue Anmeldungen in Ihrem Konto.',
        en: 'New sign-ins to your account.',
        es: 'Nuevos accesos a tu cuenta.',
        fr: 'Les nouvelles connexions à votre compte.',
        it: 'I nuovi accessi al tuo account.',
        'pt-br': 'Novos acessos à sua conta.',
      },
      name: {
        de: 'Sicherheit',
        en: 'Security',
        es: 'Seguridad',
        fr: 'Sécurité',
        it: 'Sicurezza',
        'pt-br': 'Segurança',
      },
    },
  },
  channels: {
    email: wordsWith('notice_email', {
      de: 'E-Mail',
      en: 'E-mail',
      es: 'Correo',
      fr: 'E-mail',
      it: 'E-mail',
      'pt-br': 'E-mail',
    }),
    in_app: wordsWith('notice_in_app', {
      de: 'In der Anwendung',
      en: 'In the application',
      es: 'En la aplicación',
      fr: 'Dans l’application',
      it: 'Nell’applicazione',
      'pt-br': 'No aplicativo',
    }),
    whatsapp: wordsWith('notice_whatsapp', {
      de: 'WhatsApp',
      en: 'WhatsApp',
      es: 'WhatsApp',
      fr: 'WhatsApp',
      it: 'WhatsApp',
      'pt-br': 'WhatsApp',
    }),
  },
  description: wordsWith('notice_in_app', {
    de: 'Was in Ihrem Konto passiert ist, das Neueste zuerst.',
    en: 'What happened in your account, newest first.',
    es: 'Lo que pasó en tu cuenta, lo más nuevo primero.',
    fr: 'Ce qui s’est passé sur votre compte, le plus récent d’abord.',
    it: 'Cosa è successo nel tuo account, prima le novità.',
    'pt-br': 'O que aconteceu na sua conta, do mais novo ao mais antigo.',
  }),
  empty: wordsWith('notice_in_app', {
    de: 'Noch keine Benachrichtigungen',
    en: 'No notifications yet',
    es: 'Todavía no hay avisos',
    fr: 'Aucune notification pour l’instant',
    it: 'Ancora nessun avviso',
    'pt-br': 'Nenhum aviso ainda',
  }),
  emptyDescription: wordsWith('notice_in_app', {
    de: 'Hier erscheint, was in Ihrem Konto passiert.',
    en: 'What happens in your account shows up here.',
    es: 'Aquí aparece lo que pasa en tu cuenta.',
    fr: 'Ce qui se passe sur votre compte apparaît ici.',
    it: 'Qui compare quello che succede nel tuo account.',
    'pt-br': 'O que acontecer na sua conta aparece aqui.',
  }),
  emptyUnread: wordsWith('notice_in_app', {
    de: 'Alles gelesen',
    en: 'Everything is read',
    es: 'Todo leído',
    fr: 'Tout est lu',
    it: 'Tutto letto',
    'pt-br': 'Tudo lido',
  }),
  emptyUnreadDescription: wordsWith('notice_in_app', {
    de: 'Keine ungelesene Benachrichtigung.',
    en: 'No notification is waiting for you.',
    es: 'Ningún aviso te espera.',
    fr: 'Aucune notification ne vous attend.',
    it: 'Nessun avviso ti aspetta.',
    'pt-br': 'Nenhum aviso esperando por você.',
  }),
  markAllRead: wordsWith('notice_in_app', {
    de: 'Alle als gelesen markieren',
    en: 'Mark all as read',
    es: 'Marcar todo como leído',
    fr: 'Tout marquer comme lu',
    it: 'Segna tutto come letto',
    'pt-br': 'Marcar tudo como lido',
  }),
  markRead: wordsWith('notice_in_app', {
    de: 'Als gelesen markieren',
    en: 'Mark as read',
    es: 'Marcar como leído',
    fr: 'Marquer comme lu',
    it: 'Segna come letto',
    'pt-br': 'Marcar como lido',
  }),
  markUnread: wordsWith('notice_in_app', {
    de: 'Als ungelesen markieren',
    en: 'Mark as unread',
    es: 'Marcar como no leído',
    fr: 'Marquer comme non lu',
    it: 'Segna come non letto',
    'pt-br': 'Marcar como não lido',
  }),
  notDone: wordsWith('notice_in_app', {
    de: 'Die Benachrichtigung wurde nicht geändert',
    en: 'The notification was not changed',
    es: 'El aviso no se cambió',
    fr: 'La notification n’a pas été modifiée',
    it: 'L’avviso non è stato modificato',
    'pt-br': 'O aviso não foi alterado',
  }),
  nothingUnread: wordsWith('notice_in_app', {
    de: 'Nichts Ungelesenes',
    en: 'Nothing unread',
    es: 'Nada sin leer',
    fr: 'Rien de non lu',
    it: 'Niente da leggere',
    'pt-br': 'Nada por ler',
  }),
  preferences: {
    notSaved: {
      de: 'Ihre Auswahl wurde nicht gespeichert',
      en: 'Your choice was not saved',
      es: 'Tu elección no se guardó',
      fr: 'Votre choix n’a pas été enregistré',
      it: 'La tua scelta non è stata salvata',
      'pt-br': 'Sua escolha não foi salva',
    },
  },
  title: wordsWith('notice_in_app', {
    de: 'Benachrichtigungen',
    en: 'Notifications',
    es: 'Avisos',
    fr: 'Notifications',
    it: 'Avvisi',
    'pt-br': 'Avisos',
  }),
  topics: wordsWith('notice_in_app', {
    iam: {
      new_sign_in: {
        title: {
          de: 'Neue Anmeldung in Ihrem Konto',
          en: 'New sign-in to your account',
          es: 'Nuevo acceso a tu cuenta',
          fr: 'Nouvelle connexion à votre compte',
          it: 'Nuovo accesso al tuo account',
          'pt-br': 'Novo acesso à sua conta',
        },
      },
    },
  }),
}

/** The apps `create` writes, each serving the person's own notices and switches. */
export function hasNotices(
  audience: string | undefined,
  features?: Features,
): boolean {
  if (features?.has('notice_preference') === false) {
    return false
  }

  return (
    audience === 'backoffice' ||
    (audience === 'console' && features?.has('company') !== false)
  )
}
