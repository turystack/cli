import type { CopyTree } from './i18n.js'
import { wordsWith } from './web-copy-conditions.js'

// turystack-proof:pattern-data — this file emits translations as source text.

/** The person deletes their own account, from the end of their profile. */
export const PROFILE_DELETION_COPY: CopyTree = {
  delete: {
    de: 'Konto löschen',
    en: 'Delete account',
    es: 'Eliminar cuenta',
    fr: 'Supprimer le compte',
    it: 'Elimina account',
    'pt-br': 'Excluir conta',
  },
  description: {
    de: 'Sie verlieren den Zugriff, und das lässt sich nicht rückgängig machen.',
    en: 'You lose access, and it cannot be undone.',
    es: 'Pierdes el acceso y no se puede deshacer.',
    fr: 'Vous perdez l’accès, et c’est irréversible.',
    it: 'Perdi l’accesso e non si può annullare.',
    'pt-br': 'Você perde o acesso, e não dá para desfazer.',
  },
  kinds: {
    organization: wordsWith('company', {
      de: '{count, plural, one {Organisation, die Sie verlassen} other {Organisationen, die Sie verlassen}}',
      en: '{count, plural, one {organization you leave} other {organizations you leave}}',
      es: '{count, plural, one {organización que dejas} other {organizaciones que dejas}}',
      fr: '{count, plural, one {organisation que vous quittez} other {organisations que vous quittez}}',
      it: '{count, plural, one {organizzazione che lasci} other {organizzazioni che lasci}}',
      'pt-br':
        '{count, plural, one {organização que você deixa} other {organizações que você deixa}}',
    }),
    other: {
      de: '{count, plural, one {Eintrag} other {Einträge}}',
      en: '{count, plural, one {record} other {records}}',
      es: '{count, plural, one {registro} other {registros}}',
      fr: '{count, plural, one {enregistrement} other {enregistrements}}',
      it: '{count, plural, one {elemento} other {elementi}}',
      'pt-br': '{count, plural, one {registro} other {registros}}',
    },
    session: {
      de: '{count, plural, one {Sitzung wird beendet} other {Sitzungen werden beendet}}',
      en: '{count, plural, one {session is signed out} other {sessions are signed out}}',
      es: '{count, plural, one {sesión se cierra} other {sesiones se cierran}}',
      fr: '{count, plural, one {session est fermée} other {sessions sont fermées}}',
      it: '{count, plural, one {sessione viene chiusa} other {sessioni vengono chiuse}}',
      'pt-br':
        '{count, plural, one {sessão é encerrada} other {sessões são encerradas}}',
    },
  },
  title: {
    de: 'Ihr Konto löschen?',
    en: 'Delete your account?',
    es: '¿Eliminar tu cuenta?',
    fr: 'Supprimer votre compte ?',
    it: 'Eliminare il tuo account?',
    'pt-br': 'Excluir sua conta?',
  },
}

/** The provider accounts the person signs in with, and the way to unlink one. */
export const PROFILE_SOCIAL_IDENTITIES_COPY: CopyTree = wordsWith(
  'sign_in_social',
  {
    linked: {
      de: 'Verknüpft',
      en: 'Linked',
      es: 'Vinculada',
      fr: 'Associé',
      it: 'Collegato',
      'pt-br': 'Vinculada',
    },
    title: {
      de: 'Verknüpfte Konten',
      en: 'Linked accounts',
      es: 'Cuentas vinculadas',
      fr: 'Comptes associés',
      it: 'Account collegati',
      'pt-br': 'Contas vinculadas',
    },
    unlink: {
      de: 'Trennen',
      en: 'Unlink',
      es: 'Desvincular',
      fr: 'Dissocier',
      it: 'Scollega',
      'pt-br': 'Desvincular',
    },
    unlinkDescription: {
      de: 'Sie melden sich mit diesem Konto nicht mehr an.',
      en: 'You no longer sign in with this account.',
      es: 'Ya no entrarás con esta cuenta.',
      fr: 'Vous ne vous connecterez plus avec ce compte.',
      it: 'Non accederai più con questo account.',
      'pt-br': 'Você deixa de entrar com esta conta.',
    },
    unlinked: {
      de: '{provider}-Konto getrennt',
      en: '{provider} account unlinked',
      es: 'Cuenta de {provider} desvinculada',
      fr: 'Compte {provider} dissocié',
      it: 'Account {provider} scollegato',
      'pt-br': 'Conta {provider} desvinculada',
    },
    unlinkOf: {
      de: '{provider} trennen',
      en: 'Unlink {provider}',
      es: 'Desvincular {provider}',
      fr: 'Dissocier {provider}',
      it: 'Scollega {provider}',
      'pt-br': 'Desvincular {provider}',
    },
    unlinkTitle: {
      de: '{provider} trennen?',
      en: 'Unlink {provider}?',
      es: '¿Desvincular {provider}?',
      fr: 'Dissocier {provider} ?',
      it: 'Scollegare {provider}?',
      'pt-br': 'Desvincular {provider}?',
    },
  },
)

/** The person's own photo: sent, changed and removed from the head of their profile. */
export const PROFILE_PHOTO_COPY: CopyTree = {
  cancel: {
    de: 'Abbrechen',
    en: 'Cancel',
    es: 'Cancelar',
    fr: 'Annuler',
    it: 'Annulla',
    'pt-br': 'Cancelar',
  },
  dialog: {
    de: 'Erscheint neben Ihrem Namen.',
    en: 'It shows beside your name.',
    es: 'Aparece junto a tu nombre.',
    fr: 'Elle apparaît à côté de votre nom.',
    it: 'Appare accanto al tuo nome.',
    'pt-br': 'Aparece ao lado do seu nome.',
  },
  label: {
    de: 'Foto',
    en: 'Photo',
    es: 'Foto',
    fr: 'Photo',
    it: 'Foto',
    'pt-br': 'Foto',
  },
  notSaved: {
    de: 'Ihr Foto wurde nicht gespeichert',
    en: 'Your photo was not saved',
    es: 'Tu foto no se guardó',
    fr: 'Votre photo n’a pas été enregistrée',
    it: 'La tua foto non è stata salvata',
    'pt-br': 'Sua foto não foi salva',
  },
  notSent: {
    de: 'Das Foto wurde nicht hochgeladen. Versuchen Sie es erneut.',
    en: 'The photo was not sent. Try again.',
    es: 'La foto no se envió. Inténtalo de nuevo.',
    fr: 'La photo n’a pas été envoyée. Réessayez.',
    it: 'La foto non è stata inviata. Riprova.',
    'pt-br': 'A foto não foi enviada. Tente de novo.',
  },
  preview: {
    de: 'Ihr neues Foto',
    en: 'Your new photo',
    es: 'Tu nueva foto',
    fr: 'Votre nouvelle photo',
    it: 'La tua nuova foto',
    'pt-br': 'Sua nova foto',
  },
  remove: {
    de: 'Entfernen',
    en: 'Remove',
    es: 'Quitar',
    fr: 'Retirer',
    it: 'Rimuovi',
    'pt-br': 'Remover',
  },
  removeDescription: {
    de: 'Stattdessen erscheinen Ihre Initialen.',
    en: 'Your initials show in its place.',
    es: 'En su lugar aparecen tus iniciales.',
    fr: 'Vos initiales la remplacent.',
    it: 'Al suo posto appaiono le tue iniziali.',
    'pt-br': 'No lugar dela aparecem as suas iniciais.',
  },
  removed: {
    de: 'Ihr Foto wurde entfernt',
    en: 'Your photo was removed',
    es: 'Tu foto se quitó',
    fr: 'Votre photo a été retirée',
    it: 'La tua foto è stata rimossa',
    'pt-br': 'Sua foto foi removida',
  },
  removeLabel: {
    de: 'Foto entfernen',
    en: 'Remove photo',
    es: 'Quitar la foto',
    fr: 'Retirer la photo',
    it: 'Rimuovi la foto',
    'pt-br': 'Remover a foto',
  },
  removeTitle: {
    de: 'Ihr Foto entfernen?',
    en: 'Remove your photo?',
    es: '¿Quitar tu foto?',
    fr: 'Retirer votre photo ?',
    it: 'Rimuovere la tua foto?',
    'pt-br': 'Remover sua foto?',
  },
  required: {
    de: 'Wählen Sie ein Foto aus',
    en: 'Choose a photo',
    es: 'Elige una foto',
    fr: 'Choisissez une photo',
    it: 'Scegli una foto',
    'pt-br': 'Escolha uma foto',
  },
  saved: {
    de: 'Ihr Foto wurde gespeichert',
    en: 'Your photo was saved',
    es: 'Tu foto se guardó',
    fr: 'Votre photo a été enregistrée',
    it: 'La tua foto è stata salvata',
    'pt-br': 'Sua foto foi salva',
  },
  send: {
    de: 'Hochladen',
    en: 'Send',
    es: 'Enviar',
    fr: 'Envoyer',
    it: 'Invia',
    'pt-br': 'Enviar',
  },
  sendLabel: {
    de: 'Foto hochladen',
    en: 'Send a photo',
    es: 'Enviar una foto',
    fr: 'Envoyer une photo',
    it: 'Invia una foto',
    'pt-br': 'Enviar uma foto',
  },
  submit: {
    de: 'Speichern',
    en: 'Save',
    es: 'Guardar',
    fr: 'Enregistrer',
    it: 'Salva',
    'pt-br': 'Salvar',
  },
  title: {
    de: 'Ihr Foto',
    en: 'Your photo',
    es: 'Tu foto',
    fr: 'Votre photo',
    it: 'La tua foto',
    'pt-br': 'Sua foto',
  },
}

/** What the storage library refuses of a file a write takes; `@turystack/react-i18n` words none of its codes. */
export const STORAGE_COPY: CopyTree = {
  errors: {
    object_not_found: {
      de: 'Diese Datei ist nicht mehr verfügbar. Laden Sie sie erneut hoch.',
      en: 'This file is no longer available. Send it again.',
      es: 'Este archivo ya no está disponible. Envíalo de nuevo.',
      fr: 'Ce fichier n’est plus disponible. Envoyez-le à nouveau.',
      it: 'Questo file non è più disponibile. Invialo di nuovo.',
      'pt-br': 'Este arquivo não está mais disponível. Envie de novo.',
    },
    upload_not_owned: {
      de: 'Diese Datei wurde von einem anderen Konto hochgeladen.',
      en: 'This file was sent by another account.',
      es: 'Otra cuenta envió este archivo.',
      fr: 'Ce fichier a été envoyé par un autre compte.',
      it: 'Questo file è stato inviato da un altro account.',
      'pt-br': 'Este arquivo foi enviado por outra conta.',
    },
  },
}
